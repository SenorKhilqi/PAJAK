/**
 * Halaman CSCK-1 — Kartu Sediaan Produksi per Varian
 * Server Component dengan filter variantId + rentang tanggal
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatDateShort, formatNumber } from "@/lib/utils";
import { calculateStockProduction } from "@/lib/calculations/stock-production";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "CSCK-1 — Kartu Stok Produksi" };

export default async function StockProductionPage(
  props: PageProps<"/reports/stock-production">
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const sp = await props.searchParams;
  const variantId = String(sp.variantId ?? "");
  const dateFrom = String(sp.dateFrom ?? "");
  const dateTo = String(sp.dateTo ?? "");

  const variants = await db.productVariant.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });

  let rows: ReturnType<typeof calculateStockProduction> = [];
  let variant = variants.find((v) => v.id === variantId) ?? null;

  if (variantId) {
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
        document: { select: { docNumber: true, date: true, status: true, cancelReason: true } },
        variant: { select: { contentPerPack: true } },
      },
      orderBy: [{ document: { date: "asc" } }, { id: "asc" }],
    });

    rows = calculateStockProduction(
      entries.map((e) => ({
        id: e.id,
        date: e.document.date,
        docNumber: e.document.docNumber,
        packCount: e.packCount,
        contentPerPack: parseFloat(e.variant.contentPerPack.toString()),
        isCancelled: e.document.status === "CANCELLED",
      }))
    );
  }

  const currentBalance = rows.length > 0 ? rows[rows.length - 1].runningBalance : 0;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">CSCK-1 — Kartu Sediaan Produksi</h1>
          <p className="text-[hsl(var(--muted-foreground))] text-sm">Saldo stok bahan/produk sebelum dikemas</p>
        </div>
        {variantId && rows.length > 0 && (
          <Link
            href={`/api/export/excel?type=csck1&variantId=${variantId}&dateFrom=${dateFrom}&dateTo=${dateTo}`}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-green-500/30 text-green-400
                       hover:bg-green-500/10 transition-colors text-sm font-medium"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export Excel
          </Link>
        )}
      </div>

      {/* Filter */}
      <form className="glass-card p-4" method="get">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-[hsl(var(--muted-foreground))] mb-1">Varian Produk</label>
            <select
              name="variantId"
              defaultValue={variantId}
              className="px-3 py-2 rounded-lg bg-[hsl(var(--input))] border border-[hsl(var(--border))]
                         text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 min-w-48"
            >
              <option value="">— Pilih Varian —</option>
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.brand} — {v.contentPerPack.toString()} {v.contentUnit.toLowerCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[hsl(var(--muted-foreground))] mb-1">Dari Tanggal</label>
            <input type="date" name="dateFrom" defaultValue={dateFrom}
              className="px-3 py-2 rounded-lg bg-[hsl(var(--input))] border border-[hsl(var(--border))] text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50" />
          </div>
          <div>
            <label className="block text-xs text-[hsl(var(--muted-foreground))] mb-1">Sampai Tanggal</label>
            <input type="date" name="dateTo" defaultValue={dateTo}
              className="px-3 py-2 rounded-lg bg-[hsl(var(--input))] border border-[hsl(var(--border))] text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50" />
          </div>
          <button type="submit"
            className="px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white rounded-lg text-sm font-medium transition-colors">
            Tampilkan
          </button>
        </div>
      </form>

      {/* Summary */}
      {variantId && variant && (
        <div className="flex gap-4">
          <div className="glass-card p-4 flex-1">
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-1">Varian</div>
            <div className="font-semibold text-white">{variant.brand}</div>
            <div className="text-sm text-[hsl(var(--muted-foreground))]">
              {variant.contentPerPack.toString()} {variant.contentUnit.toLowerCase()} / kemasan · {variant.productType}
            </div>
          </div>
          <div className="glass-card p-4 text-right">
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-1">Saldo Akhir</div>
            <div className={`text-2xl font-bold font-mono ${currentBalance < 0 ? "text-red-400" : "text-blue-400"}`}>
              {formatNumber(currentBalance)}
            </div>
            <div className="text-sm text-[hsl(var(--muted-foreground))]">{variant.contentUnit.toLowerCase()}</div>
          </div>
        </div>
      )}

      {/* Table */}
      {!variantId ? (
        <div className="glass-card p-8 text-center text-[hsl(var(--muted-foreground))]">
          Pilih varian produk untuk menampilkan kartu stok.
        </div>
      ) : rows.length === 0 ? (
        <div className="glass-card p-8 text-center text-[hsl(var(--muted-foreground))]">
          Tidak ada data untuk filter yang dipilih.
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>No. Dokumen</th>
                  <th className="num">Jml Kemasan</th>
                  <th className="num">Total {variant?.contentUnit}</th>
                  <th className="num">Saldo Berjalan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={row.isCancelled ? "cancelled" : ""}>
                    <td className="text-sm">{formatDateShort(row.date)}</td>
                    <td className="font-mono text-sm">{row.docNumber}</td>
                    <td className="num font-mono">{formatNumber(row.packCount)}</td>
                    <td className="num font-mono">{formatNumber(row.totalContent)}</td>
                    <td className={`num font-mono font-semibold ${row.runningBalance < 0 ? "text-red-400" : "text-blue-300"}`}>
                      {formatNumber(row.runningBalance)}
                    </td>
                    <td>
                      {row.isCancelled ? (
                        <span className="badge badge-red">Dibatalkan</span>
                      ) : (
                        <span className="badge badge-green">Final</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
