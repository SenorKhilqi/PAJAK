"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NewVariantPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    code: "",
    productType: "TIS",
    brand: "",
    contentPerPack: "",
    contentUnit: "GRAM",
    hje: "",
    exciseTariff: "",
    isActive: true,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const payload = {
        ...formData,
        contentPerPack: Number(formData.contentPerPack),
        hje: Number(formData.hje),
        exciseTariff: Number(formData.exciseTariff),
      };

      const res = await fetch("/api/master/variants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan varian");
      } else {
        router.push("/master/variants");
        router.refresh();
      }
    } catch (err) {
      setError("Terjadi kesalahan saat menyimpan");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-4 bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
        <Link
          href="/master/variants"
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-gray-900"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Tambah Varian Baru</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Buat varian produk baru untuk digunakan dalam pelaporan.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Kode Varian</label>
            <input
              required
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              placeholder="Contoh: TIS75"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Jenis Produk</label>
            <select
              value={formData.productType}
              onChange={(e) => setFormData({ ...formData, productType: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50 bg-white"
            >
              <option value="TIS">TIS (Tembakau Iris)</option>
              <option value="SKT">SKT (Sigaret Kretek Tangan)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">Merek</label>
          <input
            required
            type="text"
            value={formData.brand}
            onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
            className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            placeholder="Merek Produk"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Isi per Kemasan</label>
            <input
              required
              type="number"
              min="1"
              value={formData.contentPerPack}
              onChange={(e) => setFormData({ ...formData, contentPerPack: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Satuan</label>
            <select
              value={formData.contentUnit}
              onChange={(e) => setFormData({ ...formData, contentUnit: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50 bg-white"
            >
              <option value="GRAM">Gram (gr)</option>
              <option value="BATANG">Batang (btg)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">HJE (Rp)</label>
            <input
              required
              type="number"
              min="0"
              value={formData.hje}
              onChange={(e) => setFormData({ ...formData, hje: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Tarif Cukai (Rp)</label>
            <input
              required
              type="number"
              min="0"
              value={formData.exciseTariff}
              onChange={(e) => setFormData({ ...formData, exciseTariff: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 mt-2">
          <input
            type="checkbox"
            id="isActive"
            checked={formData.isActive}
            onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="isActive" className="text-sm font-medium text-gray-700">
            Varian Aktif (muncul di pilihan dropdown)
          </label>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-red-600 text-sm flex items-center gap-2 font-medium">
            <span className="text-lg leading-none">⚠️</span> {error}
          </div>
        )}

        <div className="flex gap-3 pt-4 border-t border-gray-100">
          <Link
            href="/master/variants"
            className="px-6 py-2.5 border border-gray-200 text-gray-700 rounded-lg text-sm font-semibold hover:bg-gray-50 transition-colors"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-2.5 bg-[#0066ff] hover:bg-blue-600 text-white rounded-lg text-sm font-semibold disabled:opacity-60 transition-colors shadow-sm"
          >
            {loading ? "Menyimpan..." : "Simpan Varian"}
          </button>
        </div>
      </form>
    </div>
  );
}
