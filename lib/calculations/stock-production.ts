/**
 * Kalkulasi saldo berjalan untuk CSCK-1 (Kartu Sediaan Produksi)
 *
 * Prinsip utama:
 * - Saldo TIDAK disimpan di database — selalu dihitung ulang dari daftar transaksi
 * - Input dari ProductionEntry yang statusnya bukan CANCELLED
 * - Saldo berjalan = kumulatif jumlah kemasan (pack) atau konten (batang/gram)
 *
 * Di Excel CSCK-1:
 * - Kolom Pemasukan/Produksi (+) = total produksi dari CK4C per varian
 * - Kolom Pengeluaran/Pengemasan (-) = diasumsikan = produksi (langsung dikemas)
 * - Saldo = selalu 0 kecuali ada selisih waktu produksi vs pengemasan
 *
 * Catatan bisnis: Di format Excel yang ada, produksi dan pengemasan terjadi
 * bersamaan sehingga saldo CSCK-1 umumnya nol. Tapi kita tetap track keduanya
 * untuk akurasi laporan resmi ke Bea Cukai.
 */

export interface StockProductionTx {
  id: string;
  date: Date;
  docNumber: string;
  packCount: number;
  contentPerPack: number; // batang / gram per kemasan
  isCancelled: boolean;
}

export interface StockProductionRow {
  id: string;
  date: Date;
  docNumber: string;
  packCount: number;
  totalContent: number;  // packCount × contentPerPack
  runningBalance: number; // saldo berjalan (dalam satuan content: batang / gram)
  isCancelled: boolean;
}

/**
 * Hitung saldo berjalan kartu stok produksi (CSCK-1) untuk 1 varian.
 *
 * @param transactions - Daftar transaksi produksi dari DB, sudah diurutkan
 *                       berdasarkan (date ASC, id ASC).
 * @param openingBalance - Saldo awal (untuk kasus migrasi dari Excel).
 *                         Default 0 untuk sistem baru.
 * @returns Array row lengkap dengan running balance di setiap baris.
 */
export function calculateStockProduction(
  transactions: StockProductionTx[],
  openingBalance = 0
): StockProductionRow[] {
  let balance = openingBalance;

  return transactions.map((tx) => {
    const totalContent = tx.packCount * tx.contentPerPack;

    if (!tx.isCancelled) {
      // Produksi langsung = pengemasan, jadi saldo berubah saat produksi
      // dan kembali saat dikemas. Dalam implementasi ini kita track net change.
      balance += totalContent;
    }

    return {
      id: tx.id,
      date: tx.date,
      docNumber: tx.docNumber,
      packCount: tx.packCount,
      totalContent,
      runningBalance: balance,
      isCancelled: tx.isCancelled,
    };
  });
}

/**
 * Kalkulasi agregat bulanan — untuk grafik tren produksi di dashboard.
 */
export function aggregateMonthlyProduction(
  transactions: StockProductionTx[]
): Map<string, number> {
  const monthlyMap = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.isCancelled) continue;
    const key = `${tx.date.getFullYear()}-${String(tx.date.getMonth() + 1).padStart(2, "0")}`;
    const current = monthlyMap.get(key) ?? 0;
    monthlyMap.set(key, current + tx.packCount * tx.contentPerPack);
  }

  return monthlyMap;
}

/**
 * Validasi: apakah saldo di setiap titik tidak negatif?
 * Mengembalikan array peringatan (bukan error — sesuai requirement: warning saja).
 */
export function validateStockProductionBalance(
  rows: StockProductionRow[]
): { rowId: string; date: Date; balance: number }[] {
  return rows
    .filter((row) => !row.isCancelled && row.runningBalance < 0)
    .map((row) => ({
      rowId: row.id,
      date: row.date,
      balance: row.runningBalance,
    }));
}
