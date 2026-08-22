/**
 * Kalkulasi saldo berjalan untuk CSCK-3 (Kartu Sediaan Pita Cukai)
 *
 * Satu kartu stok pita cukai per varian produk (1 bungkus = 1 pita cukai).
 *
 * Sumber mutasi pita cukai:
 * (+) OPENING_BALANCE  — saldo awal (migrasi dari Excel)
 * (+) RECEIVED         — penerimaan pita dari Bea Cukai
 * (-) USED             — pemakaian pita = jumlah kemasan dari ProductionEntry
 * (-) RETURNED         — pengembalian pita ke Bea Cukai
 *
 * Rumus saldo:
 * Saldo_n = Saldo_(n-1) + Penerimaan(+) - Pemakaian(-) - Pengembalian(-)
 */

export type ExciseStickTxType = "OPENING_BALANCE" | "RECEIVED" | "USED" | "RETURNED";

export interface ExciseStickTx {
  id: string;
  date: Date;
  reference: string; // nomor surat BC / nomor dokumen produksi
  txType: ExciseStickTxType;
  quantity: number;
  isCancelled: boolean; // hanya berlaku untuk USED (dari ProductionDocument CANCELLED)
}

export interface ExciseStickRow {
  id: string;
  date: Date;
  reference: string;
  txType: ExciseStickTxType;
  quantity: number;
  // Nilai per kolom laporan
  received: number;  // penerimaan & saldo awal (+)
  used: number;      // pemakaian produksi (-)
  returned: number;  // pengembalian ke BC (-)
  // Saldo berjalan setelah transaksi ini
  runningBalance: number;
  isCancelled: boolean;
}

/**
 * Hitung saldo berjalan kartu stok pita cukai (CSCK-3) untuk 1 varian.
 *
 * @param transactions - Semua transaksi pita (saldo awal, penerimaan, pemakaian, pengembalian),
 *                       diurutkan berdasarkan (date ASC, id ASC).
 *                       PENTING: transaksi USED yang berasal dari dokumen CANCELLED
 *                       harus memiliki isCancelled=true agar tidak dikurangi dari saldo.
 */
export function calculateExciseStamps(
  transactions: ExciseStickTx[]
): ExciseStickRow[] {
  let balance = 0;

  return transactions.map((tx) => {
    let received = 0;
    let used = 0;
    let returned = 0;

    if (!tx.isCancelled) {
      switch (tx.txType) {
        case "OPENING_BALANCE":
          received = tx.quantity;
          balance += tx.quantity;
          break;

        case "RECEIVED":
          received = tx.quantity;
          balance += tx.quantity;
          break;

        case "USED":
          used = tx.quantity;
          balance -= tx.quantity;
          break;

        case "RETURNED":
          returned = tx.quantity;
          balance -= tx.quantity;
          break;
      }
    }

    return {
      id: tx.id,
      date: tx.date,
      reference: tx.reference,
      txType: tx.txType,
      quantity: tx.quantity,
      received,
      used,
      returned,
      runningBalance: balance,
      isCancelled: tx.isCancelled,
    };
  });
}

/**
 * Ringkasan saldo saat ini per varian — untuk dashboard & header laporan
 */
export function getCurrentStampBalance(rows: ExciseStickRow[]): number {
  if (rows.length === 0) return 0;
  return rows[rows.length - 1].runningBalance;
}

/**
 * Validasi: saldo pita tidak boleh negatif (warning)
 */
export function validateStampBalance(
  rows: ExciseStickRow[]
): { rowId: string; date: Date; txType: ExciseStickTxType; balance: number }[] {
  return rows
    .filter((row) => !row.isCancelled && row.runningBalance < 0)
    .map((row) => ({
      rowId: row.id,
      date: row.date,
      txType: row.txType,
      balance: row.runningBalance,
    }));
}
