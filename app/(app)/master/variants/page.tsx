/**
 * Halaman Master Data Varian Produk
 * CRUD: tambah, edit status aktif/non-aktif
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { formatNumber } from "@/lib/utils";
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
    <div className="max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Master Varian Produk</h1>
          <p className="text-[hsl(var(--muted-foreground))] text-sm mt-1">
            Kelola daftar varian produk yang dapat dipilih saat input produksi.
          </p>
        </div>
        {isSupervisor && (
          <a
            href="/master/variants/new"
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Tambah Varian
          </a>
        )}
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="report-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Jenis</th>
                <th>Merek</th>
                <th className="num">Isi / Kemasan</th>
                <th className="num">HJE (Rp)</th>
                <th className="num">Tarif Cukai</th>
                <th className="num">Jml Transaksi</th>
                <th>Status</th>
                {isSupervisor && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {variants.map((v) => (
                <tr key={v.id} className={v.isActive ? "" : "opacity-50"}>
                  <td className="font-mono text-xs">{v.code}</td>
                  <td>
                    <span className={`badge ${v.productType === "SKT" ? "badge-blue" : "badge-green"}`}>
                      {v.productType}
                    </span>
                  </td>
                  <td className="font-medium">{v.brand}</td>
                  <td className="num font-mono">
                    {formatNumber(parseFloat(v.contentPerPack.toString()))} {v.contentUnit.toLowerCase()}
                  </td>
                  <td className="num font-mono">{formatNumber(parseFloat(v.hje.toString()))}</td>
                  <td className="num font-mono">{parseFloat(v.exciseTariff.toString()) > 0 ? formatNumber(parseFloat(v.exciseTariff.toString())) : "—"}</td>
                  <td className="num font-mono">{v._count.productionEntries.toLocaleString("id-ID")}</td>
                  <td>
                    <span className={`badge ${v.isActive ? "badge-green" : "badge-gray"}`}>
                      {v.isActive ? "Aktif" : "Non-aktif"}
                    </span>
                  </td>
                  {isSupervisor && (
                    <td>
                      <a
                        href={`/master/variants/${v.id}/edit`}
                        className="text-blue-400 hover:text-blue-300 text-sm transition-colors"
                      >
                        Edit
                      </a>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="glass-card p-4 text-sm text-[hsl(var(--muted-foreground))]">
        <p className="font-medium text-white mb-1">ℹ️ Catatan:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Varian yang sudah punya transaksi tidak bisa dihapus — hanya bisa dinonaktifkan</li>
          <li>Varian non-aktif tidak akan muncul di form input produksi</li>
          <li>Perubahan kode varian akan mempengaruhi laporan — hati-hati mengubahnya</li>
        </ul>
      </div>
    </div>
  );
}
