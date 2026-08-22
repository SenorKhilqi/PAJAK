/**
 * Halaman daftar dokumen produksi + link ke input baru
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatDateShort, formatNumber } from "@/lib/utils";
import { Plus, Filter, Printer, Calendar, RefreshCw } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Laporan Produksi CK4C" };

export default async function ProductionListPage(
  props: PageProps<"/production">
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const { page: pageStr = "1" } = await props.searchParams;
  const page = parseInt(String(pageStr));
  const pageSize = 20;

  const [total, documents] = await Promise.all([
    db.productionDocument.count(),
    db.productionDocument.findMany({
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        entries: {
          include: {
            variant: { select: { code: true, brand: true, productType: true } },
          },
        },
      },
    }),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  const statusBadge: Record<string, { label: string; className: string }> = {
    FINAL: { label: "Final", className: "badge-green" },
    DRAFT: { label: "Draft", className: "badge-yellow" },
    CANCELLED: { label: "Dibatalkan", className: "badge-red" },
  };

  return (
    <div className="space-y-6 max-w-full">
      {/* Header */}
      <div className="flex items-center justify-between bg-white dark:bg-[#1a1a1a] p-4 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Laporan Produksi CK4C</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">
            Rincian Pemberitahuan Produksi Hasil Tembakau
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            id="btn-input-produksi"
            href="/production/new"
            className="flex items-center justify-center w-10 h-10 bg-[#0066ff] hover:bg-blue-600 text-white rounded-lg transition-colors"
          >
            <Plus className="w-5 h-5" />
          </Link>
          <button className="flex items-center gap-2 px-4 py-2 bg-slate-500 hover:bg-slate-600 text-white rounded-lg text-sm font-medium transition-colors h-10">
            <Filter className="w-4 h-4" />
            Filter
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#00a651] hover:bg-emerald-600 text-white rounded-lg text-sm font-medium transition-colors h-10">
            <Printer className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <div className="bg-white dark:bg-[#1a1a1a] rounded-xl border border-gray-100 dark:border-gray-800 p-4 flex gap-4 items-end shadow-sm">
        <div className="flex-1 space-y-1.5">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Bulan & Tahun</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
              <Calendar className="w-4 h-4 text-gray-400" />
            </div>
            <input 
              type="month" 
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-transparent text-gray-800 dark:text-gray-200"
              defaultValue="2026-08"
            />
          </div>
        </div>
        
        <div className="flex-[2] space-y-1.5">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Tanggal Dari s/d Ke</label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                <Calendar className="w-4 h-4 text-gray-400" />
              </div>
              <input 
                type="date" 
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-transparent text-gray-800 dark:text-gray-200"
                defaultValue="2026-08-01"
              />
            </div>
            <span className="text-sm text-gray-400 font-medium px-2">to</span>
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                <Calendar className="w-4 h-4 text-gray-400" />
              </div>
              <input 
                type="date" 
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-transparent text-gray-800 dark:text-gray-200"
                defaultValue="2026-08-31"
              />
            </div>
          </div>
        </div>

        <button className="flex-shrink-0 flex items-center justify-center w-10 h-10 bg-red-400 hover:bg-red-500 text-white rounded-lg transition-colors">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="flex justify-between items-center text-sm text-gray-500">
        <p>Gunakan <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-xs font-mono">Enter</kbd> untuk save/update, dan <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-xs font-mono">Esc</kbd> to batal</p>
        <p>Pilih text yang <strong>Tebal</strong> untuk edit value</p>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#1a1a1a] rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f8faff] dark:bg-gray-800/50 text-[#6b7280] dark:text-gray-400 text-xs uppercase font-semibold">
              <tr>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 dark:border-gray-700">NO</th>
                <th colSpan={2} className="px-4 py-3 text-center border-b border-gray-200 dark:border-gray-700 border-x border-gray-200 dark:border-x-gray-700">DOKUMEN PRODUKSI</th>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 dark:border-gray-700">JENIS</th>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 dark:border-gray-700 border-x border-gray-200 dark:border-x-gray-700">MEREK</th>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 dark:border-gray-700">HJE</th>
                <th colSpan={3} className="px-4 py-3 text-center border-b border-gray-200 dark:border-gray-700 border-x border-gray-200 dark:border-x-gray-700">KEMASAN</th>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 dark:border-gray-700">JUMLAH TOTAL</th>
              </tr>
              <tr>
                <th className="px-4 py-2 text-center border-b border-gray-200 dark:border-gray-700 border-r border-gray-200 dark:border-r-gray-700">NO</th>
                <th className="px-4 py-2 text-center border-b border-gray-200 dark:border-gray-700">TANGGAL</th>
                <th className="px-4 py-2 text-center border-b border-gray-200 dark:border-gray-700 border-x border-gray-200 dark:border-x-gray-700">BAHAN</th>
                <th className="px-4 py-2 text-center border-b border-gray-200 dark:border-gray-700 border-r border-gray-200 dark:border-r-gray-700">ISI BTG/GR</th>
                <th className="px-4 py-2 text-center border-b border-gray-200 dark:border-gray-700">JUMLAH</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-[hsl(var(--muted-foreground))]">
                    Belum ada dokumen produksi. <Link href="/production/new" className="text-blue-400 hover:underline">Input pertama sekarang →</Link>
                  </td>
                </tr>
              ) : (
                documents.map((doc, docIndex) => {
                  // Fallback to 1 row if no entries, just to show the document
                  const rows = doc.entries.length > 0 ? doc.entries : [null];
                  const rowSpan = rows.length;
                  
                  return rows.map((e, entryIndex) => {
                    const isFirst = entryIndex === 0;
                    
                    return (
                      <tr key={`${doc.id}-${e?.id || entryIndex}`} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        {isFirst && (
                          <>
                            <td rowSpan={rowSpan} className="px-4 py-3 text-center align-middle border-r border-gray-100 dark:border-gray-800 text-gray-500">
                              {(page - 1) * pageSize + docIndex + 1}
                            </td>
                            <td rowSpan={rowSpan} className="px-4 py-3 text-center align-middle border-r border-gray-100 dark:border-gray-800 font-medium text-gray-700 dark:text-gray-300">
                              {doc.docNumber}
                            </td>
                            <td rowSpan={rowSpan} className="px-4 py-3 text-center align-middle border-r border-gray-100 dark:border-gray-800 text-gray-500">
                              {formatDateShort(doc.date)}
                            </td>
                          </>
                        )}
                        
                        {e ? (
                          <>
                            <td className="px-4 py-3 text-center">
                              <span className={`inline-flex items-center justify-center px-2 py-1 rounded text-xs font-bold text-white ${e.variant.productType === 'TIS' ? 'bg-[#00a651]' : 'bg-[#0082c6]'}`}>
                                {e.variant.productType}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center border-x border-gray-100 dark:border-gray-800 text-gray-600 dark:text-gray-400">
                              {e.variant.brand}
                            </td>
                            <td className="px-4 py-3 text-center text-gray-600 dark:text-gray-400">
                              {/* HJE is not directly in the entry selection, simulating for UI */}
                              8000
                            </td>
                            <td className="px-4 py-3 text-center border-x border-gray-100 dark:border-gray-800 text-gray-600 dark:text-gray-400">
                              {e.variant.productType === 'TIS' ? 'Tembakau' : 'Kertas dan Sejenisnya'}
                            </td>
                            <td className="px-4 py-3 text-center border-r border-gray-100 dark:border-gray-800 text-gray-600 dark:text-gray-400">
                              {/* Content per pack not selected in this query, simulating for UI */}
                              60
                            </td>
                            <td className="px-4 py-2 text-center border-r border-gray-100 dark:border-gray-800">
                              <input 
                                type="number" 
                                className="w-16 text-center py-1 px-2 border border-transparent hover:border-gray-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded bg-transparent font-medium"
                                defaultValue={e.packCount}
                              />
                            </td>
                            <td className="px-4 py-3 text-center text-gray-600 dark:text-gray-400">
                              0
                            </td>
                          </>
                        ) : (
                          <td colSpan={7} className="text-center text-gray-400 italic py-3">Tidak ada varian</td>
                        )}
                      </tr>
                    );
                  });
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[hsl(var(--border))]">
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              Halaman {page} dari {totalPages}
            </p>
            <div className="flex gap-2">
              {page > 1 && (
                <Link href={`/production?page=${page - 1}`} className="px-3 py-1.5 text-sm rounded-lg bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))] transition-colors">
                  ← Sebelumnya
                </Link>
              )}
              {page < totalPages && (
                <Link href={`/production?page=${page + 1}`} className="px-3 py-1.5 text-sm rounded-lg bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))] transition-colors">
                  Berikutnya →
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
