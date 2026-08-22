/**
 * API Route: GET /api/reports/csck1
 *
 * Mengembalikan data kartu stok produksi (CSCK-1) per varian.
 * Saldo berjalan dihitung server-side dari semua transaksi.
 */
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import {
  calculateStockProduction,
  type StockProductionTx,
} from "@/lib/calculations/stock-production";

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

  // Ambil semua entries untuk varian ini, termasuk status dokumen
  // Urut berdasarkan tanggal lalu id untuk konsistensi saldo berjalan
  const entries = await db.productionEntry.findMany({
    where: {
      variantId,
      document: {
        date: {
          ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
          ...(dateTo ? { lte: new Date(dateTo) } : {}),
        },
      },
    },
    include: {
      document: {
        select: {
          docNumber: true,
          date: true,
          status: true,
          cancelReason: true,
        },
      },
      variant: {
        select: {
          contentPerPack: true,
          contentUnit: true,
          brand: true,
          productType: true,
        },
      },
    },
    orderBy: [{ document: { date: "asc" } }, { id: "asc" }],
  });

  // Transform ke format kalkulasi
  const transactions: StockProductionTx[] = entries.map((e) => ({
    id: e.id,
    date: e.document.date,
    docNumber: e.document.docNumber,
    packCount: e.packCount,
    contentPerPack: parseFloat(e.variant.contentPerPack.toString()),
    isCancelled: e.document.status === "CANCELLED",
  }));

  const rows = calculateStockProduction(transactions);

  return Response.json({
    variantId,
    variant: entries[0]?.variant ?? null,
    rows,
    summary: {
      totalTransactions: rows.length,
      activeTransactions: rows.filter((r) => !r.isCancelled).length,
      currentBalance: rows.length > 0 ? rows[rows.length - 1].runningBalance : 0,
    },
  });
}
