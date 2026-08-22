import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const productType = searchParams.get("productType");
  const contentPerPack = searchParams.get("contentPerPack");
  const year = parseInt(searchParams.get("year") || String(new Date().getFullYear()));
  const month = parseInt(searchParams.get("month") || String(new Date().getMonth() + 1));

  if (!productType || !contentPerPack) {
    return NextResponse.json({ error: "productType and contentPerPack are required" }, { status: 400 });
  }

  const variant = await db.productVariant.findFirst({
    where: { 
      productType: productType as any,
      contentPerPack: Number(contentPerPack)
    }
  });

  if (!variant) {
    return NextResponse.json({ error: "Variant not found" }, { status: 404 });
  }

  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  // 1. Get AffixingEvents (Pemasukan)
  const affixingEvents = await db.affixingEvent.findMany({
    where: {
      variantId: variant.id,
      date: { gte: startDate, lte: endDate }
    }
  });

  const affixingByDate: Record<string, any> = {};
  for (const entry of affixingEvents) {
    const dateStr = entry.date.toISOString().split("T")[0];
    if (!affixingByDate[dateStr]) {
      affixingByDate[dateStr] = { packCount: 0, notes: "" };
    }
    affixingByDate[dateStr].packCount += entry.packCount;
    if (entry.notes) affixingByDate[dateStr].notes = entry.notes;
  }

  // 2. Get SalesEntries (Pengeluaran)
  const salesEntries = await db.salesEntry.findMany({
    where: {
      variantId: variant.id,
      date: { gte: startDate, lte: endDate }
    }
  });

  const salesByDate: Record<string, any> = {};
  for (const entry of salesEntries) {
    const dateStr = entry.date.toISOString().split("T")[0];
    if (!salesByDate[dateStr]) {
      salesByDate[dateStr] = { packCount: 0, notes: "" };
    }
    salesByDate[dateStr].packCount += entry.packCount;
    if (entry.notes) salesByDate[dateStr].notes = entry.notes;
  }

  // 3. Get Previous Balance (Saldo Awal) in packs
  const pastAffixing = await db.affixingEvent.aggregate({
    _sum: { packCount: true },
    where: { variantId: variant.id, date: { lt: startDate } }
  });
  
  const pastSales = await db.salesEntry.aggregate({
    _sum: { packCount: true },
    where: { variantId: variant.id, date: { lt: startDate } }
  });

  const initialBalancePacks = (pastAffixing._sum.packCount || 0) - (pastSales._sum.packCount || 0);

  return NextResponse.json({
    data: {
      variant,
      initialBalancePacks,
      affixingByDate,
      salesByDate
    }
  });
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { variantId, date, type, packCount, notes } = body;
    const entryDate = new Date(date);
    const userId = session.user.id;
    const count = Number(packCount) || 0;

    if (type === "AFFIXING") {
      // Find existing for this date
      const existing = await db.affixingEvent.findFirst({
        where: { variantId, date: {
          gte: new Date(entryDate.getFullYear(), entryDate.getMonth(), entryDate.getDate()),
          lt: new Date(entryDate.getFullYear(), entryDate.getMonth(), entryDate.getDate() + 1)
        }}
      });

      if (existing) {
        await db.affixingEvent.update({
          where: { id: existing.id },
          data: { packCount: count, notes: notes || "" }
        });
      } else {
        await db.affixingEvent.create({
          data: {
            variantId,
            date: entryDate,
            packCount: count,
            notes: notes || "",
            createdBy: userId
          }
        });
      }
    } else if (type === "SALES") {
      // Find existing for this date
      const existing = await db.salesEntry.findFirst({
        where: { variantId, date: {
          gte: new Date(entryDate.getFullYear(), entryDate.getMonth(), entryDate.getDate()),
          lt: new Date(entryDate.getFullYear(), entryDate.getMonth(), entryDate.getDate() + 1)
        }}
      });

      if (existing) {
        await db.salesEntry.update({
          where: { id: existing.id },
          data: { packCount: count, notes: notes || "" }
        });
      } else {
        await db.salesEntry.create({
          data: {
            variantId,
            date: entryDate,
            packCount: count,
            notes: notes || "",
            createdBy: userId
          }
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving CSCK9:", error);
    return NextResponse.json({ error: "Failed to save data" }, { status: 500 });
  }
}
