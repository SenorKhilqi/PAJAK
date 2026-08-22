/**
 * API Route: GET /api/reports/csck3
 *
 * Kartu Stok Pita Cukai (CSCK-3) per varian.
 * Sumber: ExciseStickEntry (saldo awal, penerimaan, pengembalian)
 *       + ProductionEntry (pemakaian otomatis = jumlah kemasan)
 */
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import {
  calculateExciseStamps,
  getCurrentStampBalance,
  type ExciseStickTx,
} from "@/lib/calculations/excise-stamps";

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

  // Ambil semua mutasi pita cukai secara paralel
  const [stickEntries, productionEntries, variant] = await Promise.all([
    db.exciseStickEntry.findMany({
      where: { variantId, date: dateFilter },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    }),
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
    db.productVariant.findUnique({
      where: { id: variantId },
      select: { brand: true, productType: true, code: true },
    }),
  ]);

  // Gabungkan semua transaksi pita
  const transactions: ExciseStickTx[] = [
    // Saldo awal, penerimaan, pengembalian dari ExciseStickEntry
    ...stickEntries.map((e) => ({
      id: e.id,
      date: e.date,
      reference: e.reference || `${e.entryType}-${e.id.slice(-6).toUpperCase()}`,
      txType: e.entryType as ExciseStickTx["txType"],
      quantity: e.quantity,
      isCancelled: false,
    })),
    // Pemakaian pita dari produksi (otomatis = jumlah kemasan)
    ...productionEntries.map((e) => ({
      id: `used-${e.id}`,
      date: e.document.date,
      reference: e.document.docNumber,
      txType: "USED" as const,
      quantity: e.packCount,
      isCancelled: e.document.status === "CANCELLED",
    })),
  ].sort((a, b) => {
    const dateDiff = a.date.getTime() - b.date.getTime();
    if (dateDiff !== 0) return dateDiff;
    // Saldo awal selalu duluan di hari yang sama
    if (a.txType === "OPENING_BALANCE") return -1;
    if (b.txType === "OPENING_BALANCE") return 1;
    return a.id.localeCompare(b.id);
  });

  const rows = calculateExciseStamps(transactions);

  return Response.json({
    variantId,
    variant,
    rows,
    summary: {
      currentBalance: getCurrentStampBalance(rows),
      totalReceived: rows.reduce((s, r) => s + r.received, 0),
      totalUsed: rows.reduce((s, r) => s + r.used, 0),
      totalReturned: rows.reduce((s, r) => s + r.returned, 0),
    },
  });
}
