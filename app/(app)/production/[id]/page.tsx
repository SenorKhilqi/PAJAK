/**
 * Halaman detail dokumen produksi + form pembatalan
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { formatDateShort, formatDateIndo, formatNumber } from "@/lib/utils";
import CancelDocumentButton from "./CancelButton";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Detail Dokumen Produksi" };

export default async function ProductionDetailPage(
  props: PageProps<"/production/[id]">
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const { id } = await props.params;

  const [document, user] = await Promise.all([
    db.productionDocument.findUnique({
      where: { id },
      include: {
        entries: {
          include: {
            variant: true,
          },
          orderBy: { variant: { sortOrder: "asc" } },
        },
      },
    }),
    db.user.findUnique({ where: { id: session.user.id } }),
  ]);

  if (!document) notFound();

  const isSupervisor = user?.role === "SUPERVISOR";
  const canCancel = isSupervisor && document.status !== "CANCELLED";

  const statusBadge: Record<string, { label: string; color: string }> = {
    FINAL: { label: "Final", color: "badge-green" },
    DRAFT: { label: "Draft", color: "badge-yellow" },
    CANCELLED: { label: "Dibatalkan", color: "badge-red" },
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/production"
          className="p-2 rounded-lg hover:bg-[hsl(var(--secondary))] transition-colors"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white font-mono">{document.docNumber}</h1>
            <span className={`badge ${statusBadge[document.status]?.color ?? "badge-gray"}`}>
              {statusBadge[document.status]?.label ?? document.status}
            </span>
          </div>
          <p className="text-[hsl(var(--muted-foreground))] text-sm mt-1">
            Tanggal: {formatDateIndo(document.date)}
          </p>
        </div>
      </div>

      {/* Detail Card */}
      <div className="glass-card p-6 space-y-5">
        <h2 className="font-semibold text-white">Rincian Produksi (CK4C)</h2>

        <div className="overflow-x-auto">
          <table className="report-table">
            <thead>
              <tr>
                <th>Jenis</th>
                <th>Merek</th>
                <th>Isi / Kemasan</th>
                <th>HJE</th>
                <th className="num">Jml Kemasan</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {document.entries.map((entry) => {
                const totalContent = entry.packCount * parseFloat(entry.variant.contentPerPack.toString());
                return (
                  <tr key={entry.id}>
                    <td>
                      <span className={`badge ${entry.variant.productType === "SKT" ? "badge-blue" : "badge-green"}`}>
                        {entry.variant.productType}
                      </span>
                    </td>
                    <td className="font-medium">{entry.variant.brand}</td>
                    <td className="font-mono text-sm">
                      {entry.variant.contentPerPack.toString()} {entry.variant.contentUnit.toLowerCase()}
                    </td>
                    <td className="font-mono text-sm">
                      Rp {formatNumber(parseFloat(entry.variant.hje.toString()))}
                    </td>
                    <td className="num font-mono">{formatNumber(entry.packCount)}</td>
                    <td className="num font-mono">
                      {formatNumber(totalContent)} {entry.variant.contentUnit.toLowerCase()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {document.notes && (
          <div className="text-sm text-[hsl(var(--muted-foreground))]">
            <span className="font-medium text-white">Catatan: </span>
            {document.notes}
          </div>
        )}
      </div>

      {/* Audit info */}
      <div className="glass-card p-5 text-sm space-y-2 text-[hsl(var(--muted-foreground))]">
        <h3 className="font-medium text-white">Audit Trail</h3>
        <div>Dibuat oleh: <span className="text-white">{document.createdBy}</span></div>
        <div>Waktu input: <span className="text-white">{formatDateShort(document.createdAt)} {document.createdAt.toLocaleTimeString("id-ID")}</span></div>
        {document.status === "CANCELLED" && (
          <>
            <div className="mt-3 pt-3 border-t border-[hsl(var(--border))]">
              <div className="text-red-400 font-medium mb-1">Dokumen Dibatalkan</div>
              <div>Alasan: <span className="text-white">{document.cancelReason}</span></div>
              <div>Dibatalkan oleh: <span className="text-white">{document.cancelledBy}</span></div>
              {document.cancelledAt && (
                <div>Waktu: <span className="text-white">{formatDateShort(document.cancelledAt)} {document.cancelledAt.toLocaleTimeString("id-ID")}</span></div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Cancel button — hanya SUPERVISOR, dokumen belum dibatalkan */}
      {canCancel && (
        <div className="glass-card p-5 border-red-500/20 bg-red-500/5">
          <h3 className="font-medium text-white mb-2">Batalkan Dokumen</h3>
          <p className="text-sm text-[hsl(var(--muted-foreground))] mb-4">
            Pembatalan akan membuat dokumen tidak lagi dihitung dalam saldo kartu stok.
            Tindakan ini dicatat dalam audit trail dan tidak dapat diurungkan.
          </p>
          <CancelDocumentButton documentId={document.id} docNumber={document.docNumber} />
        </div>
      )}
    </div>
  );
}
