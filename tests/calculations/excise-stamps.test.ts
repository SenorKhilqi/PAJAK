import { describe, it, expect } from "vitest";
import {
  calculateExciseStamps,
  getCurrentStampBalance,
  validateStampBalance,
  type ExciseStickTx,
} from "../../lib/calculations/excise-stamps";

function makeTx(
  overrides: Partial<ExciseStickTx> & { id: string; txType: ExciseStickTx["txType"] }
): ExciseStickTx {
  return {
    date: new Date("2025-01-15"),
    reference: `REF-${overrides.id}`,
    quantity: 1000,
    isCancelled: false,
    ...overrides,
  };
}

describe("calculateExciseStamps (CSCK-3)", () => {
  it("Saldo awal saja: saldo = opening balance", () => {
    const txs = [makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 5000 })];
    const rows = calculateExciseStamps(txs);

    expect(rows[0].received).toBe(5000);
    expect(rows[0].runningBalance).toBe(5000);
  });

  it("Penerimaan pita → saldo bertambah", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 3000 }),
      makeTx({ id: "002", txType: "RECEIVED", quantity: 2000 }),
    ];
    const rows = calculateExciseStamps(txs);

    expect(rows[1].runningBalance).toBe(5000); // 3000 + 2000
    expect(rows[1].received).toBe(2000);
  });

  it("Pemakaian produksi → saldo berkurang", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 5000 }),
      makeTx({ id: "002", txType: "USED", quantity: 200 }), // 200 kemasan diproduksi
    ];
    const rows = calculateExciseStamps(txs);

    expect(rows[1].runningBalance).toBe(4800); // 5000 - 200
    expect(rows[1].used).toBe(200);
  });

  it("Pengembalian ke Bea Cukai → saldo berkurang", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 5000 }),
      makeTx({ id: "002", txType: "RETURNED", quantity: 500 }),
    ];
    const rows = calculateExciseStamps(txs);

    expect(rows[1].runningBalance).toBe(4500); // 5000 - 500
    expect(rows[1].returned).toBe(500);
  });

  it("Skenario lengkap: saldo awal + penerimaan + pemakaian + pengembalian", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 10000 }),
      makeTx({ id: "002", txType: "RECEIVED", quantity: 5000 }),
      makeTx({ id: "003", txType: "USED", quantity: 3000 }),
      makeTx({ id: "004", txType: "USED", quantity: 2000 }),
      makeTx({ id: "005", txType: "RETURNED", quantity: 500 }),
    ];
    const rows = calculateExciseStamps(txs);

    // Saldo akhir: 10000 + 5000 - 3000 - 2000 - 500 = 9500
    expect(rows[rows.length - 1].runningBalance).toBe(9500);
  });

  it("Pemakaian dari dokumen cancelled tidak mengurangi saldo", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 5000 }),
      makeTx({ id: "002", txType: "USED", quantity: 1000, isCancelled: true }), // dokumen dibatalkan
      makeTx({ id: "003", txType: "USED", quantity: 500 }),
    ];
    const rows = calculateExciseStamps(txs);

    expect(rows[1].runningBalance).toBe(5000); // tidak berubah karena cancelled
    expect(rows[2].runningBalance).toBe(4500); // 5000 - 500
  });

  it("Tanpa transaksi: array kosong", () => {
    expect(calculateExciseStamps([])).toHaveLength(0);
  });

  it("Verifikasi: saldo awal + semua pemasukan = semua pengeluaran + saldo akhir", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 10000 }),
      makeTx({ id: "002", txType: "RECEIVED", quantity: 5000 }),
      makeTx({ id: "003", txType: "USED", quantity: 3000 }),
      makeTx({ id: "004", txType: "USED", quantity: 2500 }),
      makeTx({ id: "005", txType: "RETURNED", quantity: 400 }),
    ];
    const rows = calculateExciseStamps(txs);
    const lastRow = rows[rows.length - 1];

    const totalIn = 10000 + 5000;
    const totalOut = 3000 + 2500 + 400;
    expect(lastRow.runningBalance).toBe(totalIn - totalOut);
  });

  it("Multiple bulan: saldo berjalan melintas bulan dengan benar", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 5000, date: new Date("2025-01-01") }),
      makeTx({ id: "002", txType: "USED", quantity: 1000, date: new Date("2025-01-10") }),
      makeTx({ id: "003", txType: "RECEIVED", quantity: 3000, date: new Date("2025-02-01") }),
      makeTx({ id: "004", txType: "USED", quantity: 800, date: new Date("2025-02-15") }),
    ];
    const rows = calculateExciseStamps(txs);

    expect(rows[1].runningBalance).toBe(4000); // 5000 - 1000
    expect(rows[2].runningBalance).toBe(7000); // 4000 + 3000
    expect(rows[3].runningBalance).toBe(6200); // 7000 - 800
  });
});

describe("getCurrentStampBalance", () => {
  it("Mengembalikan saldo dari row terakhir", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 5000 }),
      makeTx({ id: "002", txType: "USED", quantity: 1000 }),
    ];
    const rows = calculateExciseStamps(txs);
    expect(getCurrentStampBalance(rows)).toBe(4000);
  });

  it("Array kosong mengembalikan 0", () => {
    expect(getCurrentStampBalance([])).toBe(0);
  });
});

describe("validateStampBalance", () => {
  it("Warning muncul jika saldo negatif", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 100 }),
      makeTx({ id: "002", txType: "USED", quantity: 200 }), // melebihi saldo
    ];
    const rows = calculateExciseStamps(txs);
    const warnings = validateStampBalance(rows);

    expect(warnings).toHaveLength(1);
    expect(warnings[0].balance).toBe(-100);
  });

  it("Tidak ada warning jika semua saldo positif", () => {
    const txs = [
      makeTx({ id: "001", txType: "OPENING_BALANCE", quantity: 5000 }),
      makeTx({ id: "002", txType: "USED", quantity: 1000 }),
    ];
    const rows = calculateExciseStamps(txs);
    expect(validateStampBalance(rows)).toHaveLength(0);
  });
});
