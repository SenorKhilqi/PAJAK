import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format angka sebagai mata uang Rupiah
 */
export function formatRupiah(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Format angka biasa dengan pemisah ribuan (untuk jumlah batang/gram)
 */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID").format(value);
}

/**
 * Format tanggal ke format Indonesia (DD MMMM YYYY)
 */
export function formatDateIndo(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(d);
}

/**
 * Format tanggal ke format pendek (DD/MM/YYYY)
 */
export function formatDateShort(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

/**
 * Generate nomor dokumen CK4C dengan format: CK4C-YYYY-NNN
 */
export function generateDocNumber(year: number, sequence: number): string {
  return `CK4C-${year}-${String(sequence).padStart(3, "0")}`;
}

/**
 * Ambil nama bulan dalam Bahasa Indonesia
 */
export const BULAN_INDONESIA = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function getNamaBulan(month: number): string {
  return BULAN_INDONESIA[month - 1] ?? "";
}
