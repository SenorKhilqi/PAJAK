"use client";

import { useState, useEffect } from "react";

interface CompanyProfile {
  id: string;
  name: string;
  nppbkc: string;
  npwp: string;
  address: string;
  city: string;
  phone: string;
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/settings/company")
      .then((r) => r.json())
      .then((d) => setProfile(d.data))
      .catch(() => setError("Gagal memuat data perusahaan"))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setSaved(false);

    try {
      const res = await fetch("/api/settings/company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan");
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch {
      setError("Terjadi kesalahan");
    } finally {
      setSaving(false);
    }
  }

  function updateField(field: keyof CompanyProfile, value: string) {
    setProfile((prev) => prev ? { ...prev, [field]: value } : prev);
  }

  if (loading) {
    return <div className="animate-pulse space-y-4 max-w-2xl">
      {[1,2,3,4].map(i => <div key={i} className="h-16 bg-[hsl(var(--muted))] rounded-lg" />)}
    </div>;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Data Perusahaan</h1>
        <p className="text-[hsl(var(--muted-foreground))] text-sm mt-1">
          Data ini akan muncul di header semua laporan yang dicetak / di-export ke Bea Cukai.
        </p>
      </div>

      <form onSubmit={handleSave} className="glass-card p-6 space-y-4">
        {[
          { id: "company-name", label: "Nama Perusahaan", field: "name" as const, placeholder: "CV. Contoh Tobacco" },
          { id: "company-nppbkc", label: "NPPBKC", field: "nppbkc" as const, placeholder: "000000-XXXXXXX" },
          { id: "company-npwp", label: "NPWP", field: "npwp" as const, placeholder: "00.000.000.0-000.000" },
          { id: "company-address", label: "Alamat", field: "address" as const, placeholder: "Jl. Contoh No. 1" },
          { id: "company-city", label: "Kota", field: "city" as const, placeholder: "Malang" },
          { id: "company-phone", label: "Telepon", field: "phone" as const, placeholder: "0341-000000" },
        ].map(({ id, label, field, placeholder }) => (
          <div key={field}>
            <label htmlFor={id} className="block text-sm font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              {label}
            </label>
            <input
              id={id}
              type="text"
              value={profile?.[field] ?? ""}
              onChange={(e) => updateField(field, e.target.value)}
              placeholder={placeholder}
              className="w-full px-3 py-2.5 rounded-lg bg-[hsl(var(--input))] border border-[hsl(var(--border))]
                         text-white placeholder:text-[hsl(var(--muted-foreground))]
                         focus:outline-none focus:ring-2 focus:ring-blue-500/50 text-sm"
            />
          </div>
        ))}

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2.5 text-red-400 text-sm">
            {error}
          </div>
        )}
        {saved && (
          <div className="rounded-lg bg-green-500/10 border border-green-500/20 px-3 py-2.5 text-green-400 text-sm">
            ✅ Data perusahaan berhasil disimpan.
          </div>
        )}

        <button
          id="save-company-btn"
          type="submit"
          disabled={saving}
          className="w-full py-2.5 bg-blue-500 hover:bg-blue-400 text-white rounded-lg text-sm font-medium
                     disabled:opacity-60 transition-colors"
        >
          {saving ? "Menyimpan..." : "Simpan Data Perusahaan"}
        </button>
      </form>
    </div>
  );
}
