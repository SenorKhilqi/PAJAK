"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { formatNumber } from "@/lib/utils";

interface Variant {
  id: string;
  code: string;
  productType: string;
  brand: string;
  contentPerPack: number;
  contentUnit: string;
  hje: number;
  sortOrder: number;
}

export default function NewProductionPage() {
  const router = useRouter();
  const [variants, setVariants] = useState<Variant[]>([]);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [packCounts, setPackCounts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loadingVariants, setLoadingVariants] = useState(true);

  useEffect(() => {
    fetch("/api/master/variants")
      .then((r) => r.json())
      .then((data) => {
        setVariants(data.data ?? []);
        // Inisialisasi semua packCount ke ""
        const init: Record<string, string> = {};
        for (const v of data.data ?? []) init[v.id] = "";
        setPackCounts(init);
      })
      .catch(() => setError("Gagal memuat daftar varian produk"))
      .finally(() => setLoadingVariants(false));
  }, []);

  function setCount(variantId: string, value: string) {
    // Hanya angka non-negatif
    if (value !== "" && (isNaN(parseInt(value)) || parseInt(value) < 0)) return;
    setPackCounts((prev) => ({ ...prev, [variantId]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    // Kumpulkan entries yang diisi (packCount > 0)
    const entries = Object.entries(packCounts)
      .filter(([, v]) => v !== "" && parseInt(v) > 0)
      .map(([variantId, packCount]) => ({ variantId, packCount: parseInt(packCount) }));

    if (entries.length === 0) {
      setError("Minimal isi 1 varian produk");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, notes, entries }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan dokumen");
        return;
      }

      router.push(`/production/${data.data.id}`);
    } catch {
      setError("Terjadi kesalahan koneksi");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.back()}
          className="p-2 rounded-lg hover:bg-[hsl(var(--secondary))] transition-colors"
          aria-label="Kembali"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white">Input Produksi Baru</h1>
          <p className="text-[hsl(var(--muted-foreground))] text-sm">
            Setara 1 dokumen CK4C. No. dokumen akan digenerate otomatis.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Info card */}
        <div className="glass-card p-5 space-y-4">
          <h2 className="font-semibold text-white">Informasi Dokumen</h2>

          {/* Tanggal */}
          <div>
            <label htmlFor="prod-date" className="block text-sm font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              Tanggal Produksi <span className="text-red-400">*</span>
            </label>
            <input
              id="prod-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              max={new Date().toISOString().split("T")[0]}
              className="w-full px-3 py-2.5 rounded-lg bg-[hsl(var(--input))] border border-[hsl(var(--border))]
                         text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50
                         transition-colors text-sm"
            />
          </div>

          {/* Catatan */}
          <div>
            <label htmlFor="prod-notes" className="block text-sm font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              Catatan (opsional)
            </label>
            <textarea
              id="prod-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Keterangan tambahan..."
              className="w-full px-3 py-2.5 rounded-lg bg-[hsl(var(--input))] border border-[hsl(var(--border))]
                         text-white placeholder:text-[hsl(var(--muted-foreground))]
                         focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50
                         transition-colors text-sm resize-none"
            />
          </div>
        </div>

        {/* Jumlah per varian */}
        <div className="glass-card p-5 space-y-4">
          <h2 className="font-semibold text-white">Jumlah Kemasan per Varian</h2>
          <p className="text-xs text-[hsl(var(--muted-foreground))]">
            Isi jumlah kemasan yang diproduksi. Kolom yang dikosongkan tidak akan dicatat.
          </p>

          {loadingVariants ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-lg bg-[hsl(var(--muted))] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {variants.map((variant) => {
                const count = parseInt(packCounts[variant.id] || "0") || 0;
                const totalContent = count * variant.contentPerPack;

                return (
                  <div
                    key={variant.id}
                    className="flex items-center gap-4 p-3 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))]"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`badge text-xs ${variant.productType === "SKT" ? "badge-blue" : "badge-green"}`}>
                          {variant.productType}
                        </span>
                        <span className="font-medium text-sm text-white">{variant.brand}</span>
                      </div>
                      <div className="text-xs text-[hsl(var(--muted-foreground))]">
                        {variant.contentPerPack} {variant.contentUnit.toLowerCase()} / kemasan
                        {count > 0 && (
                          <span className="ml-2 text-blue-400 font-mono">
                            = {formatNumber(totalContent)} {variant.contentUnit.toLowerCase()} total
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id={`pack-count-${variant.id}`}
                        type="number"
                        min="0"
                        step="1"
                        value={packCounts[variant.id] ?? ""}
                        onChange={(e) => setCount(variant.id, e.target.value)}
                        placeholder="0"
                        className="w-28 px-3 py-2 rounded-lg bg-[hsl(var(--input))] border border-[hsl(var(--border))]
                                   text-white text-right font-mono text-sm
                                   focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50
                                   transition-colors"
                      />
                      <span className="text-xs text-[hsl(var(--muted-foreground))] w-14">kemasan</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Summary */}
        {Object.values(packCounts).some((v) => parseInt(v) > 0) && (
          <div className="glass-card p-4">
            <h3 className="text-sm font-medium text-[hsl(var(--muted-foreground))] mb-2">Ringkasan</h3>
            <div className="space-y-1">
              {variants
                .filter((v) => parseInt(packCounts[v.id] || "0") > 0)
                .map((v) => (
                  <div key={v.id} className="flex justify-between text-sm">
                    <span className="text-[hsl(var(--muted-foreground))]">{v.brand} ({v.contentPerPack} {v.contentUnit.toLowerCase()})</span>
                    <span className="font-mono text-white">
                      {formatNumber(parseInt(packCounts[v.id]))} kemasan ×{" "}
                      {v.contentPerPack} = {formatNumber(parseInt(packCounts[v.id]) * v.contentPerPack)} {v.contentUnit.toLowerCase()}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3 text-red-400 text-sm">
            {error}
          </div>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex-1 py-2.5 px-4 rounded-lg border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]
                       hover:text-white hover:bg-[hsl(var(--secondary))] transition-colors text-sm font-medium"
          >
            Batal
          </button>
          <button
            id="submit-production-btn"
            type="submit"
            disabled={loading}
            className="flex-1 py-2.5 px-4 rounded-lg bg-blue-500 hover:bg-blue-400 text-white
                       disabled:opacity-60 disabled:cursor-not-allowed transition-colors text-sm font-medium"
          >
            {loading ? "Menyimpan..." : "Simpan Dokumen Produksi"}
          </button>
        </div>
      </form>
    </div>
  );
}
