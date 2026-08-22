/**
 * Halaman daftar dokumen produksi + link ke input baru
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatDateShort } from "@/lib/utils";
import { Plus, Filter, Printer, Calendar, RefreshCw } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Laporan Produksi CK4C" };

export default async function ProductionListPage(
  props: PageProps<"/production">
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const searchParams = await props.searchParams;
  
  // Parse dates, default to Aug 2026 for demonstration matching the mockup
  const startDateStr = searchParams.start ? String(searchParams.start) : "2026-08-01";
  const endDateStr = searchParams.end ? String(searchParams.end) : "2026-08-31";
  const monthValue = startDateStr.substring(0, 7);

  const startDate = new Date(startDateStr);
  const endDate = new Date(endDateStr);

  const dates: Date[] = [];
  let currentDate = new Date(startDate);
  while (currentDate <= endDate) {
    dates.push(new Date(currentDate));
    currentDate.setDate(currentDate.getDate() + 1);
  }

  const [variants, existingDocs] = await Promise.all([
    db.productVariant.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
    db.productionDocument.findMany({
      where: {
        date: { gte: startDate, lte: endDate },
      },
      include: {
        entries: { include: { variant: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6 max-w-full">
      {/* Header */}
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Laporan Produksi CK4C</h1>
          <p className="text-gray-500 text-sm mt-0.5">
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
      <div className="bg-white rounded-xl border border-gray-100 p-4 flex gap-4 items-end shadow-sm">
        <div className="flex-1 space-y-1.5">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Bulan & Tahun</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
              <Calendar className="w-4 h-4 text-gray-400" />
            </div>
            <input 
              type="month" 
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-transparent text-gray-800"
              defaultValue={monthValue}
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
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-transparent text-gray-800"
                defaultValue={startDateStr}
              />
            </div>
            <span className="text-sm text-gray-400 font-medium px-2">to</span>
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                <Calendar className="w-4 h-4 text-gray-400" />
              </div>
              <input 
                type="date" 
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-transparent text-gray-800"
                defaultValue={endDateStr}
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
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm flex flex-col">
        <div className="overflow-auto max-h-[70vh] relative">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f8faff] text-[#6b7280] text-xs uppercase font-semibold sticky top-0 z-10 shadow-sm">
              <tr>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 bg-[#f8faff]">NO</th>
                <th colSpan={2} className="px-4 py-3 text-center border-b border-gray-200 border-x border-gray-200 bg-[#f8faff]">DOKUMEN PRODUKSI</th>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 bg-[#f8faff]">JENIS</th>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 border-x border-gray-200 bg-[#f8faff]">MEREK</th>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 bg-[#f8faff]">HJE</th>
                <th colSpan={3} className="px-4 py-3 text-center border-b border-gray-200 border-x border-gray-200 bg-[#f8faff]">KEMASAN</th>
                <th rowSpan={2} className="px-4 py-3 text-center align-middle border-b border-gray-200 bg-[#f8faff]">JUMLAH TOTAL</th>
              </tr>
              <tr>
                <th className="px-4 py-2 text-center border-b border-gray-200 border-r border-gray-200 bg-[#f8faff]">NO</th>
                <th className="px-4 py-2 text-center border-b border-gray-200 bg-[#f8faff]">TANGGAL</th>
                <th className="px-4 py-2 text-center border-b border-gray-200 border-x border-gray-200 bg-[#f8faff]">BAHAN</th>
                <th className="px-4 py-2 text-center border-b border-gray-200 border-r border-gray-200 bg-[#f8faff]">ISI BTG/GR</th>
                <th className="px-4 py-2 text-center border-b border-gray-200 bg-[#f8faff]">JUMLAH</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {dates.map((date, dateIndex) => {
                const dateStr = date.toISOString().split("T")[0];
                const doc = existingDocs.find(d => d.date.toISOString().split("T")[0] === dateStr);
                const docNumber = doc?.docNumber || `20268000${dateIndex + 1}`;
                const rowSpan = variants.length || 1;

                if (variants.length === 0) {
                  return (
                    <tr key={dateStr} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-center align-middle border-r border-gray-100 text-gray-500">{dateIndex + 1}</td>
                      <td className="px-4 py-3 text-center align-middle border-r border-gray-100 font-medium text-gray-700">{docNumber}</td>
                      <td className="px-4 py-3 text-center align-middle border-r border-gray-100 text-gray-500">{formatDateShort(date)}</td>
                      <td colSpan={7} className="text-center text-gray-400 italic py-3">Tidak ada varian aktif</td>
                    </tr>
                  );
                }

                return variants.map((variant, variantIndex) => {
                  const isFirst = variantIndex === 0;
                  const entry = doc?.entries.find(e => e.variantId === variant.id);
                  const packCount = entry?.packCount || 0;
                  const hjeStr = Number(variant.hje).toString();
                  const contentUnit = variant.contentUnit === "GRAM" ? "Tembakau" : "Kertas dan Sejenisnya";
                  const contentPerPack = Number(variant.contentPerPack).toString();

                  return (
                    <tr key={`${dateStr}-${variant.id}`} className="hover:bg-gray-50 transition-colors">
                      {isFirst && (
                        <>
                          <td rowSpan={rowSpan} className="px-4 py-3 text-center align-middle border-r border-gray-100 text-gray-500">
                            {dateIndex + 1}
                          </td>
                          <td rowSpan={rowSpan} className="px-4 py-3 text-center align-middle border-r border-gray-100 font-medium text-gray-700">
                            {docNumber}
                          </td>
                          <td rowSpan={rowSpan} className="px-4 py-3 text-center align-middle border-r border-gray-100 text-gray-500">
                            {formatDateShort(date)}
                          </td>
                        </>
                      )}
                      
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center justify-center px-2 py-1 rounded text-xs font-bold text-white ${variant.productType === 'TIS' ? 'bg-[#00a651]' : 'bg-[#0082c6]'}`}>
                          {variant.productType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center border-x border-gray-100 text-gray-600">
                        {variant.brand}
                      </td>
                      <td className="px-4 py-3 text-center text-gray-600">
                        {hjeStr}
                      </td>
                      <td className="px-4 py-3 text-center border-x border-gray-100 text-gray-600">
                        {variant.productType === 'TIS' && variant.brand.includes("Special") ? 'Lainnya' : contentUnit}
                      </td>
                      <td className="px-4 py-3 text-center border-r border-gray-100 text-gray-600">
                        {contentPerPack}
                      </td>
                      <td className="px-4 py-2 text-center border-r border-gray-100">
                        <input 
                          type="number" 
                          className="w-16 text-center py-1 px-2 border border-transparent hover:border-gray-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded bg-transparent font-medium"
                          defaultValue={packCount}
                        />
                      </td>
                      <td className="px-4 py-3 text-center text-gray-600">
                        0
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
