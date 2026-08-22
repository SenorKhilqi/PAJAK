/**
 * Halaman Master Data Pengguna
 * Hanya SUPERVISOR yang bisa mengakses
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { formatDateShort } from "@/lib/utils";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Master Pengguna" };

export default async function UsersPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const currentUser = await db.user.findUnique({ where: { id: session.user.id } });
  if (currentUser?.role !== "SUPERVISOR") {
    redirect("/dashboard");
  }

  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
  });

  const roleBadge: Record<string, { label: string; color: string }> = {
    SUPERVISOR: { label: "Supervisor", color: "badge-blue" },
    ADMIN: { label: "Admin Input", color: "badge-green" },
    VIEWER: { label: "Viewer", color: "badge-gray" },
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Manajemen Pengguna</h1>
          <p className="text-[hsl(var(--muted-foreground))] text-sm mt-1">
            Kelola akun karyawan yang dapat mengakses sistem CKPro.
          </p>
        </div>
        <a
          href="/master/users/new"
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-400 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Tambah Pengguna
        </a>
      </div>

      <div className="glass-card overflow-hidden">
        <table className="report-table">
          <thead>
            <tr>
              <th>Nama</th>
              <th>Email</th>
              <th>Role</th>
              <th>Terdaftar</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td className="font-medium">{user.name}</td>
                <td className="font-mono text-sm">{user.email}</td>
                <td>
                  <span className={`badge ${roleBadge[user.role]?.color ?? "badge-gray"}`}>
                    {roleBadge[user.role]?.label ?? user.role}
                  </span>
                </td>
                <td className="text-sm">{formatDateShort(user.createdAt)}</td>
                <td>
                  {user.id !== currentUser?.id ? (
                    <a
                      href={`/master/users/${user.id}/edit`}
                      className="text-blue-400 hover:text-blue-300 text-sm transition-colors"
                    >
                      Edit Role
                    </a>
                  ) : (
                    <span className="text-xs text-[hsl(var(--muted-foreground))]">(Anda)</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="glass-card p-4 text-sm">
        <p className="font-medium text-white mb-2">Hak Akses per Role:</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[hsl(var(--muted-foreground))]">
          <div>
            <div className="badge badge-blue mb-2">Supervisor</div>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Input dokumen produksi</li>
              <li>Batalkan dokumen</li>
              <li>Lihat semua laporan</li>
              <li>Export Excel/PDF</li>
              <li>Kunci periode pelaporan</li>
              <li>Kelola master data</li>
              <li>Kelola pengguna</li>
            </ul>
          </div>
          <div>
            <div className="badge badge-green mb-2">Admin Input</div>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Input dokumen produksi</li>
              <li>Lihat semua laporan</li>
              <li>Export Excel/PDF</li>
            </ul>
          </div>
          <div>
            <div className="badge badge-gray mb-2">Viewer</div>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Lihat semua laporan</li>
              <li>Export Excel/PDF</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
