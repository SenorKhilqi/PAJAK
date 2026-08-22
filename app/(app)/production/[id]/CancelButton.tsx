"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  documentId: string;
  docNumber: string;
}

export default function CancelDocumentButton({ documentId, docNumber }: Props) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleCancel() {
    if (reason.length < 10) {
      setError("Alasan minimal 10 karakter");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/production/${documentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cancelReason: reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal membatalkan dokumen");
      } else {
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }

  if (!showForm) {
    return (
      <button
        id="btn-cancel-doc"
        onClick={() => setShowForm(true)}
        className="flex items-center gap-2 px-4 py-2 rounded-lg border border-red-500/30
                   text-red-400 hover:bg-red-500/10 transition-colors text-sm font-medium"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
        Batalkan Dokumen {docNumber}
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <label htmlFor="cancel-reason" className="block text-sm font-medium text-[hsl(var(--muted-foreground))]">
        Alasan Pembatalan <span className="text-red-400">*</span>
      </label>
      <textarea
        id="cancel-reason"
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Jelaskan alasan pembatalan dokumen ini (minimal 10 karakter)..."
        className="w-full px-3 py-2.5 rounded-lg bg-[hsl(var(--input))] border border-red-500/30
                   text-white placeholder:text-[hsl(var(--muted-foreground))]
                   focus:outline-none focus:ring-2 focus:ring-red-500/50 text-sm resize-none"
      />
      {error && <p className="text-red-400 text-sm">{error}</p>}
      <div className="flex gap-3">
        <button
          onClick={() => { setShowForm(false); setError(""); setReason(""); }}
          className="px-4 py-2 rounded-lg border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]
                     hover:text-white hover:bg-[hsl(var(--secondary))] transition-colors text-sm"
        >
          Batal
        </button>
        <button
          id="confirm-cancel-btn"
          onClick={handleCancel}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-400 text-white
                     disabled:opacity-60 transition-colors text-sm font-medium"
        >
          {loading ? "Membatalkan..." : "Konfirmasi Pembatalan"}
        </button>
      </div>
    </div>
  );
}
