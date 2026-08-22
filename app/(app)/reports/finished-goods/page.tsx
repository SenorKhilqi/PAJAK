/**
 * Halaman CSCK-9 — Kartu Sediaan Barang Jadi per Varian
 * Server Component: menampilkan 2 saldo terpisah (Belum Dilekati & Sudah Dilekati)
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatDateShort, formatNumber } from "@/lib/utils";
import { calculateFinishedGoods, type FinishedGoodsTx } from "@/lib/calculations/finished-goods";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "CSCK-9 — Kartu Stok Barang Jadi" };

export default async function FinishedGoodsPage(
  props: PageProps<"/reports/finished-goods">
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

  let rows: ReturnType<typeof calculateFinishedGoods> = [];
  const variant = variants.find((v) => v.id === variantId) ?? null;

  if (variantId) {
    const dateFilter = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };

    const [productions, affixings, sales] = await Promise.all([
      db.productionEntry.findMany({
        where: { variantId, document: { date: dateFilter } },
        include: { document: { select: { docNumber: true, date: true, status: true } } },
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
    ]);

    const txs: FinishedGoodsTx[] = [
      ...productions.map((p) => ({
        id: `prod-${p.id}`, date: p.document.date, reference: p.document.docNumber,
        txType: "PRODUCTION" as const, packCount: p.packCount, isCancelled: p.document.status === "CANCELLED",
      })),
      ...affixings.map((a) => ({
        id: `aff-${a.id}`, date: a.date, reference: `LEKAT-${a.id.slice(-6).toUpperCase()}`,
        txType: "AFFIXING" as const, packCount: a.packCount, isCancelled: false,
      })),
      ...sales.map((s) => ({
        id: `sale-${s.id}`, date: s.date, reference: s.reference || `JUAL-${s.id.slice(-6).toUpperCase()}`,
        txType: "SALES" as const, packCount: s.packCount, isCancelled: false,
      })),
    ].sort((a, b) => {
      const d = a.date.getTime() - b.date.getTime();
      if (d !== 0) return d;
      const order = { PRODUCTION: 0, AFFIXING: 1, SALES: 2 };
      return order[a.txType] - order[b.txType];
    });

    rows = calculateFinishedGoods(txs);
  }

  const lastRow = rows[rows.length - 1];
  const txTypeLabel = { PRODUCTION: "Produksi Masuk", AFFIXING: "Pelekatan Pita", SALES: "Penjualan Keluar" };
  const txTypeBadge = { PRODUCTION: "badge-blue", AFFIXING: "badge-yellow", SALES: "badge-green" };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">CSCK-9 — Barang Jadi (BKC Selesai Dibuat)</h1>
          <p className="text-[hsl(var(--muted-foreground))] text-sm">Kartu stok barang jadi dengan pelekatan pita cukai</p>
        </div>
        {variantId && rows.length > 0 && (
          <Link
            href={`/api/export/excel?type=csck9&variantId=${variantId}&dateFrom=${dateFrom}&dateTo=${dateTo}`}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-green-500/30 text-green-400 hover:bg-green-500/10 transition-colors text-sm font-medium"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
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
            <select name="variantId" defaultValue={variantId}
              className="px-3 py-2 rounded-lg bg-[hsl(var(--input))] border border-[hsl(var(--border))] text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 min-w-48">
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
          <button type="submit" className="px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white rounded-lg text-sm font-medium transition-colors">
            Tampilkan
          </button>
        </div>
      </form>

      {/* Summary saldo */}
      {variantId && variant && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <div className="glass-card p-4">
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-1">Belum Dilekati</div>
            <div className={`text-xl font-bold font-mono ${(lastRow?.balanceUnaffixed ?? 0) < 0 ? "text-red-400" : "text-yellow-400"}`}>
              {formatNumber(lastRow?.balanceUnaffixed ?? 0)}
            </div>
            <div className="text-xs text-[hsl(var(--muted-foreground))]">kemasan</div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-1">Sudah Dilekati</div>
            <div className={`text-xl font-bold font-mono ${(lastRow?.balanceAffixed ?? 0) < 0 ? "text-red-400" : "text-green-400"}`}>
              {formatNumber(lastRow?.balanceAffixed ?? 0)}
            </div>
            <div className="text-xs text-[hsl(var(--muted-foreground))]">kemasan</div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-1">Total Saldo</div>
            <div className="text-xl font-bold font-mono text-blue-400">
              {formatNumber((lastRow?.balanceUnaffixed ?? 0) + (lastRow?.balanceAffixed ?? 0))}
            </div>
            <div className="text-xs text-[hsl(var(--muted-foreground))]">kemasan</div>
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
                  <th>Referensi</th>
                  <th>Jenis</th>
                  <th className="num">Jml Kemasan</th>
                  <th className="num">Belum Dilekati</th>
                  <th className="num">Sudah Dilekati</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={row.isCancelled ? "cancelled" : ""}>
                    <td className="text-sm">{formatDateShort(row.date)}</td>
                    <td className="font-mono text-sm">{row.reference}</td>
                    <td>
                      <span className={`badge ${txTypeBadge[row.txType] ?? "badge-gray"}`}>
                        {txTypeLabel[row.txType] ?? row.txType}
                      </span>
                    </td>
                    <td className="num font-mono">{formatNumber(row.packCount)}</td>
                    <td className={`num font-mono ${row.balanceUnaffixed < 0 ? "text-red-400" : "text-yellow-300"}`}>
                      {formatNumber(row.balanceUnaffixed)}
                    </td>
                    <td className={`num font-mono ${row.balanceAffixed < 0 ? "text-red-400" : "text-green-300"}`}>
                      {formatNumber(row.balanceAffixed)}
                    </td>
                    <td className="text-xs text-[hsl(var(--muted-foreground))]">
                      {row.isCancelled ? "Dibatalkan" : ""}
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
