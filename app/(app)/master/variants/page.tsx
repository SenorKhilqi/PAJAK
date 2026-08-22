/**
 * Halaman Master Data Varian Produk
 * CRUD: tambah, edit status aktif/non-aktif
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { formatNumber } from "@/lib/utils";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Master Varian Produk" };

export default async function VariantsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const user = await db.user.findUnique({ where: { id: session.user.id } });
  const isSupervisor = user?.role === "SUPERVISOR";

  const variants = await db.productVariant.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: {
        select: { productionEntries: true },
      },
    },
  });

  return (
    <div className="space-y-6 max-w-full">
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Master Varian Produk</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Kelola daftar varian produk yang dapat dipilih saat input produksi.
          </p>
        </div>
        {isSupervisor && (
          <Link
            href="/master/variants/new"
            className="flex items-center gap-2 px-4 py-2 bg-[#0066ff] hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Tambah Varian
          </Link>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f8faff] text-[#6b7280] text-xs uppercase font-semibold">
              <tr>
                <th className="px-4 py-3 text-center border-b border-gray-200">KODE</th>
                <th className="px-4 py-3 text-center border-b border-gray-200">JENIS</th>
                <th className="px-4 py-3 text-center border-b border-gray-200">MEREK</th>
                <th className="px-4 py-3 text-center border-b border-gray-200">ISI / KEMASAN</th>
                <th className="px-4 py-3 text-center border-b border-gray-200">HJE (RP)</th>
                <th className="px-4 py-3 text-center border-b border-gray-200">TARIF CUKAI</th>
                <th className="px-4 py-3 text-center border-b border-gray-200">TRX</th>
                <th className="px-4 py-3 text-center border-b border-gray-200">STATUS</th>
                {isSupervisor && <th className="px-4 py-3 text-center border-b border-gray-200">AKSI</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {variants.map((v) => (
                <tr key={v.id} className={`hover:bg-gray-50 transition-colors ${v.isActive ? "" : "opacity-50"}`}>
                  <td className="px-4 py-3 text-center font-mono text-xs text-gray-600 border-r border-gray-100">{v.code}</td>
                  <td className="px-4 py-3 text-center border-r border-gray-100">
                    <span className={`inline-flex items-center justify-center px-2 py-1 rounded text-xs font-bold text-white ${v.productType === 'TIS' ? 'bg-[#00a651]' : 'bg-[#0082c6]'}`}>
                      {v.productType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center font-medium text-gray-800 border-r border-gray-100">{v.brand}</td>
                  <td className="px-4 py-3 text-center text-gray-600 border-r border-gray-100">
                    {formatNumber(parseFloat(v.contentPerPack.toString()))} {v.contentUnit.toLowerCase()}
                  </td>
                  <td className="px-4 py-3 text-center text-gray-600 border-r border-gray-100">
                    {formatNumber(parseFloat(v.hje.toString()))}
                  </td>
                  <td className="px-4 py-3 text-center text-gray-600 border-r border-gray-100">
                    {parseFloat(v.exciseTariff.toString()) > 0 ? formatNumber(parseFloat(v.exciseTariff.toString())) : "—"}
                  </td>
                  <td className="px-4 py-3 text-center text-gray-600 border-r border-gray-100">
                    {v._count.productionEntries.toLocaleString("id-ID")}
                  </td>
                  <td className="px-4 py-3 text-center border-r border-gray-100">
                    <span className={`inline-flex items-center justify-center px-2 py-1 rounded text-xs font-bold text-white ${v.isActive ? "bg-green-500" : "bg-gray-400"}`}>
                      {v.isActive ? "Aktif" : "Non-aktif"}
                    </span>
                  </td>
                  {isSupervisor && (
                    <td className="px-4 py-3 text-center">
                      <Link
                        href={`/master/variants/${v.id}/edit`}
                        className="text-blue-500 hover:text-blue-700 hover:underline text-sm font-medium transition-colors"
                      >
                        Edit
                      </Link>
                    </td>
                  )}
                </tr>
              ))}
              {variants.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-gray-500">Belum ada varian produk</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100 text-sm text-blue-800 shadow-sm">
        <p className="font-semibold mb-1 flex items-center gap-1.5">
          <span className="text-blue-500">ℹ️</span> Catatan:
        </p>
        <ul className="list-disc list-inside space-y-1 ml-6 text-blue-700/80">
          <li>Varian yang sudah punya transaksi tidak bisa dihapus — hanya bisa dinonaktifkan.</li>
          <li>Varian non-aktif tidak akan muncul di form input produksi.</li>
          <li>Perubahan kode varian akan mempengaruhi laporan — hati-hati mengubahnya.</li>
        </ul>
      </div>
    </div>
  );
}
