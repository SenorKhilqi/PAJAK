import { describe, it, expect } from "vitest";
import {
  calculateStockProduction,
  validateStockProductionBalance,
  aggregateMonthlyProduction,
  type StockProductionTx,
} from "../../lib/calculations/stock-production";

// Helper: buat transaksi dummy
function makeTx(
  overrides: Partial<StockProductionTx> & { id: string }
): StockProductionTx {
  return {
    date: new Date("2025-01-15"),
    docNumber: `CK4C-2025-${overrides.id}`,
    packCount: 100,
    contentPerPack: 12,
    isCancelled: false,
    ...overrides,
  };
}

describe("calculateStockProduction (CSCK-1)", () => {
  it("Transaksi tunggal: saldo = totalContent", () => {
    const txs = [makeTx({ id: "001", packCount: 100, contentPerPack: 12 })];
    const rows = calculateStockProduction(txs);

    expect(rows).toHaveLength(1);
    expect(rows[0].totalContent).toBe(1200); // 100 × 12
    expect(rows[0].runningBalance).toBe(1200);
  });

  it("Multiple transaksi: saldo berantai benar", () => {
    const txs = [
      makeTx({ id: "001", date: new Date("2025-01-01"), packCount: 100, contentPerPack: 12 }),
      makeTx({ id: "002", date: new Date("2025-01-02"), packCount: 50, contentPerPack: 12 }),
      makeTx({ id: "003", date: new Date("2025-01-03"), packCount: 75, contentPerPack: 12 }),
    ];
    const rows = calculateStockProduction(txs);

    expect(rows[0].runningBalance).toBe(1200);    // 100 × 12
    expect(rows[1].runningBalance).toBe(1800);    // 1200 + 50 × 12
    expect(rows[2].runningBalance).toBe(2700);    // 1800 + 75 × 12
  });

  it("Dokumen dibatalkan (CANCELLED) tidak mempengaruhi saldo", () => {
    const txs = [
      makeTx({ id: "001", packCount: 100, contentPerPack: 12, isCancelled: false }),
      makeTx({ id: "002", packCount: 200, contentPerPack: 12, isCancelled: true }), // CANCELLED
      makeTx({ id: "003", packCount: 50, contentPerPack: 12, isCancelled: false }),
    ];
    const rows = calculateStockProduction(txs);

    expect(rows[0].runningBalance).toBe(1200);
    expect(rows[1].runningBalance).toBe(1200); // tidak berubah karena cancelled
    expect(rows[2].runningBalance).toBe(1800); // 1200 + 50 × 12
  });

  it("Dengan saldo awal (opening balance) dari migrasi Excel", () => {
    const txs = [
      makeTx({ id: "001", packCount: 100, contentPerPack: 12 }),
    ];
    const rows = calculateStockProduction(txs, 5000); // opening = 5000 batang

    expect(rows[0].runningBalance).toBe(6200); // 5000 + 100 × 12
  });

  it("Tanpa transaksi: array kosong dikembalikan", () => {
    const rows = calculateStockProduction([]);
    expect(rows).toHaveLength(0);
  });

  it("TIS: contentPerPack dalam gram dihitung dengan benar", () => {
    const txs = [makeTx({ id: "001", packCount: 200, contentPerPack: 60 })];
    const rows = calculateStockProduction(txs);

    expect(rows[0].totalContent).toBe(12000); // 200 × 60 gram
    expect(rows[0].runningBalance).toBe(12000);
  });

  it("Semua transaksi dibatalkan: saldo tetap 0", () => {
    const txs = [
      makeTx({ id: "001", packCount: 500, contentPerPack: 12, isCancelled: true }),
      makeTx({ id: "002", packCount: 300, contentPerPack: 60, isCancelled: true }),
    ];
    const rows = calculateStockProduction(txs);

    expect(rows[0].runningBalance).toBe(0);
    expect(rows[1].runningBalance).toBe(0);
  });
});

describe("validateStockProductionBalance", () => {
  it("Tidak ada warning jika semua saldo positif", () => {
    const txs = [makeTx({ id: "001", packCount: 100 })];
    const rows = calculateStockProduction(txs);
    const warnings = validateStockProductionBalance(rows);
    expect(warnings).toHaveLength(0);
  });

  it("Transaksi cancelled tidak menghasilkan warning walaupun saldo negatif", () => {
    const txs = [
      makeTx({ id: "001", packCount: 100, contentPerPack: 12, isCancelled: true }),
    ];
    const rows = calculateStockProduction(txs);
    const warnings = validateStockProductionBalance(rows);
    expect(warnings).toHaveLength(0);
  });
});

describe("aggregateMonthlyProduction", () => {
  it("Agregasi bulanan benar", () => {
    const txs = [
      makeTx({ id: "001", date: new Date("2025-01-10"), packCount: 100, contentPerPack: 12 }),
      makeTx({ id: "002", date: new Date("2025-01-20"), packCount: 50, contentPerPack: 12 }),
      makeTx({ id: "003", date: new Date("2025-02-05"), packCount: 80, contentPerPack: 12 }),
    ];
    const monthly = aggregateMonthlyProduction(txs);

    expect(monthly.get("2025-01")).toBe(1800); // (100+50) × 12
    expect(monthly.get("2025-02")).toBe(960);  // 80 × 12
  });

  it("Transaksi cancelled tidak masuk agregasi", () => {
    const txs = [
      makeTx({ id: "001", date: new Date("2025-01-10"), packCount: 100, contentPerPack: 12 }),
      makeTx({ id: "002", date: new Date("2025-01-15"), packCount: 999, isCancelled: true }),
    ];
    const monthly = aggregateMonthlyProduction(txs);

    expect(monthly.get("2025-01")).toBe(1200); // hanya tx-001
  });
});
