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

  // Define date range for the requested month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  // 1. Get ProductionEntries (Pemasukan) for this month
  const productionEntries = await db.productionEntry.findMany({
    where: {
      variantId: variant.id,
      document: {
        date: { gte: startDate, lte: endDate },
        status: "FINAL" // Only count final productions? Or any? Usually any for draft viewing
      }
    },
    include: {
      document: true
    }
  });

  // Group production by date (YYYY-MM-DD)
  const productionByDate: Record<string, number> = {};
  for (const entry of productionEntries) {
    const dateStr = entry.document.date.toISOString().split("T")[0];
    const gramAmount = entry.packCount * Number(variant.contentPerPack);
    productionByDate[dateStr] = (productionByDate[dateStr] || 0) + gramAmount;
  }

  // 2. Get Csck1Entries (Pengeluaran) for this month
  const csck1Entries = await db.csck1Entry.findMany({
    where: {
      variantId: variant.id,
      date: { gte: startDate, lte: endDate }
    }
  });

  const csck1ByDate: Record<string, any> = {};
  for (const entry of csck1Entries) {
    const dateStr = entry.date.toISOString().split("T")[0];
    csck1ByDate[dateStr] = entry;
  }

  // 3. Get Previous Balance (Saldo Awal)
  // For now, calculate from all time before startDate
  // Saldo = Total Production - Total Pengeluaran
  const pastProductions = await db.productionEntry.findMany({
    where: {
      variantId: variant.id,
      document: {
        date: { lt: startDate }
      }
    }
  });
  const pastTotalProduction = pastProductions.reduce((sum, entry) => sum + (entry.packCount * Number(variant.contentPerPack)), 0);

  const pastCsck1 = await db.csck1Entry.findMany({
    where: {
      variantId: variant.id,
      date: { lt: startDate }
    }
  });
  const pastTotalUsage = pastCsck1.reduce((sum, entry) => sum + entry.usageGram, 0);

  const initialBalance = pastTotalProduction - pastTotalUsage;

  return NextResponse.json({
    data: {
      variant,
      initialBalance,
      productionByDate,
      csck1ByDate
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
    const { variantId, date, usageGram, packagedCount, notes } = body;

    const entryDate = new Date(date);
    
    // Upsert the entry for this date and variant
    const entry = await db.csck1Entry.upsert({
      where: {
        variantId_date: {
          variantId,
          date: entryDate
        }
      },
      update: {
        usageGram: Number(usageGram),
        packagedCount: Number(packagedCount),
        notes: notes || ""
      },
      create: {
        variantId,
        date: entryDate,
        usageGram: Number(usageGram),
        packagedCount: Number(packagedCount),
        notes: notes || ""
      }
    });

    return NextResponse.json({ data: entry });
  } catch (error) {
    console.error("Error saving CSCK1:", error);
    return NextResponse.json({ error: "Failed to save data" }, { status: 500 });
  }
}
