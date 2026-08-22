/**
 * Kalkulasi saldo berjalan untuk CSCK-9 (Kartu Sediaan Barang Kena Cukai Selesai Dibuat)
 *
 * Alur CSCK-9:
 * 1. Produksi selesai → masuk ke saldo "Belum Dilekati" (+)
 * 2. Pelekatan pita cukai → keluar dari "Belum Dilekati" (-), masuk "Sudah Dilekati" (+)
 * 3. Penjualan / pengeluaran → keluar dari "Sudah Dilekati" (-)
 *
 * Dua saldo terpisah diperhitungkan:
 * - balanceUnaffixed: stok kemasan belum dilekati pita cukai
 * - balanceAffixed: stok kemasan sudah dilekati pita cukai, siap jual
 */

export type FinishedGoodsTxType = "PRODUCTION" | "AFFIXING" | "SALES";

export interface FinishedGoodsTx {
  id: string;
  date: Date;
  reference: string; // nomor dokumen / nomor faktur
  txType: FinishedGoodsTxType;
  packCount: number;
  isCancelled: boolean;
}

export interface FinishedGoodsRow {
  id: string;
  date: Date;
  reference: string;
  txType: FinishedGoodsTxType;
  packCount: number;
  // Perubahan per baris
  productionIn: number;  // produksi masuk → Belum Dilekati
  affixingOut: number;   // keluar dari Belum Dilekati
  affixingIn: number;    // masuk ke Sudah Dilekati
  salesOut: number;      // keluar dari Sudah Dilekati
  // Saldo berjalan setelah transaksi ini
  balanceUnaffixed: number;
  balanceAffixed: number;
  isCancelled: boolean;
}

/**
 * Hitung saldo berjalan kartu stok barang jadi (CSCK-9) untuk 1 varian.
 *
 * @param transactions - Daftar semua transaksi (produksi + pelekatan + penjualan),
 *                       sudah diurutkan berdasarkan (date ASC, txType, id ASC).
 *                       Urutan penting: PRODUCTION < AFFIXING < SALES per hari.
 * @param openingBalanceUnaffixed - Saldo awal "Belum Dilekati" (untuk migrasi)
 * @param openingBalanceAffixed   - Saldo awal "Sudah Dilekati" (untuk migrasi)
 */
export function calculateFinishedGoods(
  transactions: FinishedGoodsTx[],
  openingBalanceUnaffixed = 0,
  openingBalanceAffixed = 0
): FinishedGoodsRow[] {
  let balanceUnaffixed = openingBalanceUnaffixed;
  let balanceAffixed = openingBalanceAffixed;

  return transactions.map((tx) => {
    let productionIn = 0;
    let affixingOut = 0;
    let affixingIn = 0;
    let salesOut = 0;

    if (!tx.isCancelled) {
      switch (tx.txType) {
        case "PRODUCTION":
          productionIn = tx.packCount;
          balanceUnaffixed += tx.packCount;
          break;

        case "AFFIXING":
          affixingOut = tx.packCount;
          affixingIn = tx.packCount;
          balanceUnaffixed -= tx.packCount;
          balanceAffixed += tx.packCount;
          break;

        case "SALES":
          salesOut = tx.packCount;
          balanceAffixed -= tx.packCount;
          break;
      }
    }

    return {
      id: tx.id,
      date: tx.date,
      reference: tx.reference,
      txType: tx.txType,
      packCount: tx.packCount,
      productionIn,
      affixingOut,
      affixingIn,
      salesOut,
      balanceUnaffixed,
      balanceAffixed,
      isCancelled: tx.isCancelled,
    };
  });
}

/**
 * Validasi saldo: tidak boleh negatif (warning, bukan blocking)
 */
export interface BalanceWarning {
  rowId: string;
  date: Date;
  txType: FinishedGoodsTxType;
  balanceUnaffixed: number;
  balanceAffixed: number;
}

export function validateFinishedGoodsBalance(
  rows: FinishedGoodsRow[]
): BalanceWarning[] {
  return rows
    .filter(
      (row) =>
        !row.isCancelled &&
        (row.balanceUnaffixed < 0 || row.balanceAffixed < 0)
    )
    .map((row) => ({
      rowId: row.id,
      date: row.date,
      txType: row.txType,
      balanceUnaffixed: row.balanceUnaffixed,
      balanceAffixed: row.balanceAffixed,
    }));
}
