/**
 * Halaman CSCK-3 — Kartu Sediaan Pita Cukai
 * Menampilkan semua varian berdampingan dalam satu tabel
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatDateShort, formatNumber } from "@/lib/utils";
import { calculateExciseStamps, type ExciseStickTx } from "@/lib/calculations/excise-stamps";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "CSCK-3 — Kartu Stok Pita Cukai" };

export default async function ExciseStampsPage(
  props: PageProps<"/reports/excise-stamps">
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

  let rows: ReturnType<typeof calculateExciseStamps> = [];
  const variant = variants.find((v) => v.id === variantId) ?? null;

  if (variantId) {
    const dateFilter = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };

    const [stickEntries, productionEntries] = await Promise.all([
      db.exciseStickEntry.findMany({
        where: { variantId, date: dateFilter },
        orderBy: [{ date: "asc" }, { id: "asc" }],
      }),
      db.productionEntry.findMany({
        where: { variantId, document: { date: dateFilter } },
        include: { document: { select: { docNumber: true, date: true, status: true } } },
        orderBy: [{ document: { date: "asc" } }, { id: "asc" }],
      }),
    ]);

    const txs: ExciseStickTx[] = [
      ...stickEntries.map((e) => ({
        id: e.id, date: e.date, reference: e.reference || e.entryType,
        txType: e.entryType as ExciseStickTx["txType"], quantity: e.quantity, isCancelled: false,
      })),
      ...productionEntries.map((e) => ({
        id: `used-${e.id}`, date: e.document.date, reference: e.document.docNumber,
        txType: "USED" as const, quantity: e.packCount, isCancelled: e.document.status === "CANCELLED",
      })),
    ].sort((a, b) => {
      const d = a.date.getTime() - b.date.getTime();
      if (d !== 0) return d;
      if (a.txType === "OPENING_BALANCE") return -1;
      if (b.txType === "OPENING_BALANCE") return 1;
      return a.id.localeCompare(b.id);
    });

    rows = calculateExciseStamps(txs);
  }

  const lastRow = rows[rows.length - 1];
  const txTypeLabel: Record<string, string> = {
    OPENING_BALANCE: "Saldo Awal", RECEIVED: "Penerimaan", USED: "Pemakaian", RETURNED: "Pengembalian",
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">CSCK-3 — Kartu Sediaan Pita Cukai</h1>
          <p className="text-[hsl(var(--muted-foreground))] text-sm">Stok pita cukai per merek/varian</p>
        </div>
        {variantId && rows.length > 0 && (
          <Link
            href={`/api/export/excel?type=csck3&variantId=${variantId}&dateFrom=${dateFrom}&dateTo=${dateTo}`}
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
            <label className="block text-xs text-[hsl(var(--muted-foreground))] mb-1">Varian / Merek</label>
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

      {/* Summary */}
      {variantId && variant && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="glass-card p-4">
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-1">Total Diterima</div>
            <div className="text-xl font-bold font-mono text-blue-400">
              {formatNumber(rows.reduce((s, r) => s + r.received, 0))}
            </div>
            <div className="text-xs text-[hsl(var(--muted-foreground))]">pita</div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-1">Total Terpakai</div>
            <div className="text-xl font-bold font-mono text-yellow-400">
              {formatNumber(rows.reduce((s, r) => s + r.used, 0))}
            </div>
            <div className="text-xs text-[hsl(var(--muted-foreground))]">pita</div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-1">Total Dikembalikan</div>
            <div className="text-xl font-bold font-mono text-red-400">
              {formatNumber(rows.reduce((s, r) => s + r.returned, 0))}
            </div>
            <div className="text-xs text-[hsl(var(--muted-foreground))]">pita</div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-1">Saldo Akhir</div>
            <div className={`text-xl font-bold font-mono ${(lastRow?.runningBalance ?? 0) < 0 ? "text-red-400" : "text-green-400"}`}>
              {formatNumber(lastRow?.runningBalance ?? 0)}
            </div>
            <div className="text-xs text-[hsl(var(--muted-foreground))]">pita</div>
          </div>
        </div>
      )}

      {/* Table */}
      {!variantId ? (
        <div className="glass-card p-8 text-center text-[hsl(var(--muted-foreground))]">
          Pilih varian produk untuk menampilkan kartu stok pita cukai.
        </div>
      ) : rows.length === 0 ? (
        <div className="glass-card p-8 text-center text-[hsl(var(--muted-foreground))]">
          Tidak ada data. Tambahkan saldo awal pita cukai di menu Master Data.
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis Mutasi</th>
                  <th>Referensi</th>
                  <th className="num">Penerimaan (+)</th>
                  <th className="num">Pemakaian (-)</th>
                  <th className="num">Pengembalian (-)</th>
                  <th className="num">Saldo Berjalan</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={row.isCancelled ? "cancelled" : ""}>
                    <td className="text-sm">{formatDateShort(row.date)}</td>
                    <td>
                      <span className={`badge ${
                        row.txType === "RECEIVED" || row.txType === "OPENING_BALANCE" ? "badge-blue" :
                        row.txType === "USED" ? "badge-yellow" : "badge-red"
                      }`}>
                        {txTypeLabel[row.txType] ?? row.txType}
                      </span>
                    </td>
                    <td className="font-mono text-sm">{row.reference}</td>
                    <td className="num font-mono text-blue-300">{row.received > 0 ? formatNumber(row.received) : ""}</td>
                    <td className="num font-mono text-yellow-300">{row.used > 0 ? formatNumber(row.used) : ""}</td>
                    <td className="num font-mono text-red-300">{row.returned > 0 ? formatNumber(row.returned) : ""}</td>
                    <td className={`num font-mono font-semibold ${row.runningBalance < 0 ? "text-red-400" : "text-green-300"}`}>
                      {formatNumber(row.runningBalance)}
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
