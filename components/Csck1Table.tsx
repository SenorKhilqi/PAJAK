"use client";

import { useState, useEffect } from "react";
import { formatNumber } from "@/lib/utils";

interface Csck1TableProps {
  productType: string;
  contentPerPack: number;
  year: number;
  month: number;
}

export function Csck1Table({ productType, contentPerPack, year, month }: Csck1TableProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [localInputs, setLocalInputs] = useState<Record<string, { usageGram: string, packagedCount: string, notes: string }>>({});

  useEffect(() => {
    fetchData();
  }, [productType, contentPerPack, year, month]);

  async function fetchData() {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/csck1?productType=${productType}&contentPerPack=${contentPerPack}&year=${year}&month=${month}`);
      const json = await res.json();
      if (res.ok && json.data) {
        setData(json.data);
        
        // Init local inputs
        const inputs: Record<string, any> = {};
        const daysInMonth = new Date(year, month, 0).getDate();
        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const existing = json.data.csck1ByDate[dateStr];
          inputs[dateStr] = {
            usageGram: existing?.usageGram?.toString() || "0",
            packagedCount: existing?.packagedCount?.toString() || "0",
            notes: existing?.notes || ""
          };
        }
        setLocalInputs(inputs);
      } else {
        setError(json.error || "Gagal memuat data");
      }
    } catch (err) {
      setError("Kesalahan koneksi");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(dateStr: string) {
    const input = localInputs[dateStr];
    if (!input) return;

    try {
      const payload = {
        variantId: data.variant.id,
        date: dateStr,
        usageGram: input.usageGram,
        packagedCount: input.packagedCount,
        notes: input.notes
      };

      const res = await fetch(`/api/reports/csck1`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        alert("Gagal menyimpan data");
      }
    } catch (e) {
      alert("Kesalahan koneksi saat menyimpan");
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-gray-500 animate-pulse">Memuat data...</div>;
  }
  if (error) {
    return <div className="p-8 text-center text-red-500">{error}</div>;
  }
  if (!data) return null;

  const daysInMonth = new Date(year, month, 0).getDate();
  const rows = [];
  let runningBalance = data.initialBalance;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const displayDate = `${String(d).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
    
    const production = data.productionByDate[dateStr] || 0;
    const input = localInputs[dateStr] || { usageGram: "0", packagedCount: "0", notes: "" };
    
    const usageGram = Number(input.usageGram) || 0;

    const saldoAwal = runningBalance;
    runningBalance = runningBalance + production - usageGram;

    rows.push(
      <tr key={`${dateStr}-saldo-awal`} className="bg-white hover:bg-gray-50/50">
        <td className="px-4 py-2 text-center text-gray-600 border-r border-b border-gray-100" rowSpan={3}>{d}</td>
        <td className="px-4 py-2 text-center text-gray-600 border-r border-b border-gray-100" rowSpan={3}>{displayDate}</td>
        <td className="px-4 py-2 text-gray-600 border-r border-b border-gray-100">Saldo Awal +</td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center text-gray-800 font-medium border-r border-b border-gray-100">{formatNumber(saldoAwal)}</td>
        <td className="px-4 py-2 border-b border-gray-100"></td>
      </tr>
    );

    rows.push(
      <tr key={`${dateStr}-produksi`} className="bg-white hover:bg-gray-50/50">
        <td className="px-4 py-2 text-gray-600 border-r border-b border-gray-100">Produksi +</td>
        <td className="px-4 py-2 text-center text-gray-800 font-bold border-r border-b border-gray-100">{production > 0 ? formatNumber(production) : "0"}</td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100">
          <input 
            type="text" 
            value={input.notes} 
            onChange={(e) => setLocalInputs(prev => ({ ...prev, [dateStr]: { ...prev[dateStr], notes: e.target.value } }))}
            onBlur={() => handleSave(dateStr)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave(dateStr)}
            className="w-full text-center bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1"
            placeholder="Keterangan"
          />
        </td>
      </tr>
    );

    rows.push(
      <tr key={`${dateStr}-pemakaian`} className="bg-white hover:bg-gray-50/50">
        <td className="px-4 py-2 text-gray-600 border-r border-b border-gray-100">Pemakaian -</td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100">
          <input 
            type="number"
            min="0"
            value={input.usageGram} 
            onChange={(e) => setLocalInputs(prev => ({ ...prev, [dateStr]: { ...prev[dateStr], usageGram: e.target.value } }))}
            onBlur={() => handleSave(dateStr)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave(dateStr)}
            className="w-full text-center bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1 text-gray-800"
          />
        </td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100">
          <input 
            type="number"
            min="0"
            value={input.packagedCount} 
            onChange={(e) => setLocalInputs(prev => ({ ...prev, [dateStr]: { ...prev[dateStr], packagedCount: e.target.value } }))}
            onBlur={() => handleSave(dateStr)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave(dateStr)}
            className="w-full text-center bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1 text-gray-800"
          />
        </td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 border-b border-gray-100"></td>
      </tr>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm flex flex-col">
      <div className="overflow-auto max-h-[70vh] relative">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#e8f1fd] text-gray-700 font-semibold uppercase tracking-wider sticky top-0 z-10 shadow-sm">
            <tr>
              <th className="px-4 py-4 text-center border-r border-gray-200 w-12 bg-[#e8f1fd]">NO</th>
              <th className="px-4 py-4 text-center border-r border-gray-200 w-24 bg-[#e8f1fd]">TANGGAL</th>
              <th className="px-4 py-4 text-center border-r border-gray-200 w-48 bg-[#e8f1fd]">DESKRIPSI</th>
              <th className="px-4 py-4 text-center border-r border-gray-200 w-40 bg-[#e8f1fd]">PEMASUKAN/PRODUKSI (BATANG/GRAM)</th>
              <th className="px-4 py-4 text-center border-r border-gray-200 w-40 bg-[#e8f1fd]">PENGELUARAN/PENGEMASAN (BATANG/GRAM)</th>
              <th className="px-4 py-4 text-center border-r border-gray-200 w-40 bg-[#e8f1fd]">JUMLAH KEMASAN (BUNGKUS)</th>
              <th className="px-4 py-4 text-center border-r border-gray-200 w-40 bg-[#e8f1fd]">SALDO (BATANG/ GRAM)</th>
              <th className="px-4 py-4 text-center w-48 bg-[#e8f1fd]">KETERANGAN</th>
            </tr>
          </thead>
          <tbody>
            {rows}
          </tbody>
        </table>
      </div>
      <div className="p-3 bg-gray-50 border-t border-gray-200 text-xs text-gray-500">
        <span className="font-semibold text-gray-700">Tip:</span> Tekan <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded mx-1 font-mono text-[10px]">Enter</kbd> atau klik di luar kotak untuk menyimpan perubahan pada Pemakaian/Pengemasan.
      </div>
    </div>
  );
}
