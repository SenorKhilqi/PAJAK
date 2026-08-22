/**
 * API Route: GET /api/reports/csck9
 *
 * Kartu Stok Barang Jadi (CSCK-9) per varian.
 * Menggabungkan 3 sumber: ProductionEntry, AffixingEvent, SalesEntry.
 * Saldo "Belum Dilekati" dan "Sudah Dilekati" dihitung terpisah.
 */
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import {
  calculateFinishedGoods,
  type FinishedGoodsTx,
} from "@/lib/calculations/finished-goods";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const variantId = searchParams.get("variantId");
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");

  if (!variantId) {
    return Response.json({ error: "variantId wajib diisi" }, { status: 400 });
  }

  const dateFilter = {
    ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
    ...(dateTo ? { lte: new Date(dateTo) } : {}),
  };

  // Ambil 3 jenis transaksi secara paralel
  const [productions, affixings, sales, variant] = await Promise.all([
    db.productionEntry.findMany({
      where: {
        variantId,
        document: { date: dateFilter },
      },
      include: {
        document: { select: { docNumber: true, date: true, status: true } },
      },
      orderBy: [{ document: { date: "asc" } }, { id: "asc" }],
    }),
    db.affixingEvent.findMany({
      where: { variantId, date: dateFilter },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
    db.salesEntry.findMany({
      where: { variantId, date: dateFilter },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
    db.productVariant.findUnique({
      where: { id: variantId },
      select: { brand: true, productType: true, contentUnit: true },
    }),
  ]);

  // Gabungkan dan urutkan berdasarkan tanggal, lalu tipe (PRODUCTION < AFFIXING < SALES)
  const txTypeOrder = { PRODUCTION: 0, AFFIXING: 1, SALES: 2 };

  const transactions: FinishedGoodsTx[] = [
    ...productions.map((p) => ({
      id: `prod-${p.id}`,
      date: p.document.date,
      reference: p.document.docNumber,
      txType: "PRODUCTION" as const,
      packCount: p.packCount,
      isCancelled: p.document.status === "CANCELLED",
    })),
    ...affixings.map((a) => ({
      id: `aff-${a.id}`,
      date: a.date,
      reference: `LEKAT-${a.id.slice(-6).toUpperCase()}`,
      txType: "AFFIXING" as const,
      packCount: a.packCount,
      isCancelled: false,
    })),
    ...sales.map((s) => ({
      id: `sale-${s.id}`,
      date: s.date,
      reference: s.reference || `JUAL-${s.id.slice(-6).toUpperCase()}`,
      txType: "SALES" as const,
      packCount: s.packCount,
      isCancelled: false,
    })),
  ].sort((a, b) => {
    const dateDiff = a.date.getTime() - b.date.getTime();
    if (dateDiff !== 0) return dateDiff;
    return txTypeOrder[a.txType] - txTypeOrder[b.txType];
  });

  const rows = calculateFinishedGoods(transactions);
  const lastRow = rows[rows.length - 1];

  return Response.json({
    variantId,
    variant,
    rows,
    summary: {
      currentBalanceUnaffixed: lastRow?.balanceUnaffixed ?? 0,
      currentBalanceAffixed: lastRow?.balanceAffixed ?? 0,
      totalBalance: (lastRow?.balanceUnaffixed ?? 0) + (lastRow?.balanceAffixed ?? 0),
    },
  });
}
