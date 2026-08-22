"use client";

import { useState, useEffect } from "react";
import { formatNumber } from "@/lib/utils";

interface Csck9TableProps {
  productType: string;
  contentPerPack: number;
  year: number;
  month: number;
}

export function Csck9Table({ productType, contentPerPack, year, month }: Csck9TableProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [localInputs, setLocalInputs] = useState<Record<string, {
    affixingPackCount: string;
    affixingNotes: string;
    salesPackCount: string;
    salesNotes: string;
  }>>({});

  useEffect(() => {
    fetchData();
  }, [productType, contentPerPack, year, month]);

  async function fetchData() {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/csck9?productType=${productType}&contentPerPack=${contentPerPack}&year=${year}&month=${month}`);
      const json = await res.json();
      if (res.ok && json.data) {
        setData(json.data);
        
        // Init local inputs
        const inputs: Record<string, any> = {};
        const daysInMonth = new Date(year, month, 0).getDate();
        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const affixing = json.data.affixingByDate[dateStr] || { packCount: 0, notes: "" };
          const sales = json.data.salesByDate[dateStr] || { packCount: 0, notes: "" };
          
          inputs[dateStr] = {
            affixingPackCount: affixing.packCount.toString(),
            affixingNotes: affixing.notes,
            salesPackCount: sales.packCount.toString(),
            salesNotes: sales.notes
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

  async function handleSave(dateStr: string, type: "AFFIXING" | "SALES") {
    const input = localInputs[dateStr];
    if (!input) return;

    try {
      const payload = {
        variantId: data.variant.id,
        date: dateStr,
        type,
        packCount: type === "AFFIXING" ? input.affixingPackCount : input.salesPackCount,
        notes: type === "AFFIXING" ? input.affixingNotes : input.salesNotes
      };

      const res = await fetch(`/api/reports/csck9`, {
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
  
  // Saldo is tracked in packs, converted to gram for display
  let runningBalancePacks = data.initialBalancePacks;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const displayDate = `${String(d).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
    
    const input = localInputs[dateStr] || { affixingPackCount: "0", affixingNotes: "", salesPackCount: "0", salesNotes: "" };
    
    const affixingPacks = Number(input.affixingPackCount) || 0;
    const salesPacks = Number(input.salesPackCount) || 0;

    const saldoAwalPacks = runningBalancePacks;
    runningBalancePacks = runningBalancePacks + affixingPacks - salesPacks;

    // Convert to gram/batang
    const affixingContent = affixingPacks * contentPerPack;
    const salesContent = salesPacks * contentPerPack;
    const saldoAwalContent = saldoAwalPacks * contentPerPack;

    rows.push(
      <tr key={`${dateStr}-saldo-awal`} className="bg-white hover:bg-gray-50/50">
        <td className="px-4 py-2 text-center text-gray-600 border-r border-b border-gray-100" rowSpan={3}>{d}</td>
        <td className="px-4 py-2 text-center text-gray-600 border-r border-b border-gray-100" rowSpan={3}>{displayDate}</td>
        <td className="px-4 py-2 text-gray-600 border-r border-b border-gray-100">Saldo Awal +</td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100 font-medium text-gray-700">{formatNumber(saldoAwalPacks)}</td>
        <td className="px-4 py-2 text-center text-gray-800 font-medium border-r border-b border-gray-100">{formatNumber(saldoAwalContent)}</td>
        <td className="px-4 py-2 border-b border-gray-100"></td>
      </tr>
    );

    rows.push(
      <tr key={`${dateStr}-pemasukan`} className="bg-white hover:bg-gray-50/50">
        <td className="px-4 py-2 text-gray-600 border-r border-b border-gray-100">Pemasukan +</td>
        <td className="px-4 py-2 text-center text-gray-800 font-medium border-r border-b border-gray-100">{affixingContent > 0 ? formatNumber(affixingContent) : "0"}</td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100">
          <input 
            type="number"
            min="0"
            value={input.affixingPackCount} 
            onChange={(e) => setLocalInputs(prev => ({ ...prev, [dateStr]: { ...prev[dateStr], affixingPackCount: e.target.value } }))}
            onBlur={() => handleSave(dateStr, "AFFIXING")}
            onKeyDown={(e) => e.key === 'Enter' && handleSave(dateStr, "AFFIXING")}
            className="w-full text-center bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1 text-gray-800"
          />
        </td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100">
          <input 
            type="text" 
            value={input.affixingNotes} 
            onChange={(e) => setLocalInputs(prev => ({ ...prev, [dateStr]: { ...prev[dateStr], affixingNotes: e.target.value } }))}
            onBlur={() => handleSave(dateStr, "AFFIXING")}
            onKeyDown={(e) => e.key === 'Enter' && handleSave(dateStr, "AFFIXING")}
            className="w-full text-center bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1"
            placeholder="Keterangan"
          />
        </td>
      </tr>
    );

    rows.push(
      <tr key={`${dateStr}-pengeluaran`} className="bg-white hover:bg-gray-50/50">
        <td className="px-4 py-2 text-gray-600 border-r border-b border-gray-100">Pengeluaran -</td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 text-center text-gray-800 font-medium border-r border-b border-gray-100">{salesContent > 0 ? formatNumber(salesContent) : "0"}</td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100">
          <input 
            type="number"
            min="0"
            value={input.salesPackCount} 
            onChange={(e) => setLocalInputs(prev => ({ ...prev, [dateStr]: { ...prev[dateStr], salesPackCount: e.target.value } }))}
            onBlur={() => handleSave(dateStr, "SALES")}
            onKeyDown={(e) => e.key === 'Enter' && handleSave(dateStr, "SALES")}
            className="w-full text-center bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1 text-gray-800"
          />
        </td>
        <td className="px-4 py-2 text-center border-r border-b border-gray-100"></td>
        <td className="px-4 py-2 border-b border-gray-100">
          <input 
            type="text" 
            value={input.salesNotes} 
            onChange={(e) => setLocalInputs(prev => ({ ...prev, [dateStr]: { ...prev[dateStr], salesNotes: e.target.value } }))}
            onBlur={() => handleSave(dateStr, "SALES")}
            onKeyDown={(e) => e.key === 'Enter' && handleSave(dateStr, "SALES")}
            className="w-full text-center bg-transparent focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1"
            placeholder="Keterangan"
          />
        </td>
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
              <th className="px-4 py-4 text-center border-r border-gray-200 w-40 bg-[#e8f1fd]">PEMASUKAN (BATANG/GRAM)</th>
              <th className="px-4 py-4 text-center border-r border-gray-200 w-40 bg-[#e8f1fd]">PENGELUARAN (BATANG/GRAM)</th>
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
        <span className="font-semibold text-gray-700">Tip:</span> Isi nilai di kolom <strong>Jumlah Kemasan (Bungkus)</strong>, lalu tekan <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded mx-1 font-mono text-[10px]">Enter</kbd>. Kolom Batang/Gram akan dikalkulasi secara otomatis!
      </div>
    </div>
  );
}
