import { describe, it, expect } from "vitest";
import {
  calculateFinishedGoods,
  validateFinishedGoodsBalance,
  type FinishedGoodsTx,
} from "../../lib/calculations/finished-goods";

function makeTx(
  overrides: Partial<FinishedGoodsTx> & { id: string; txType: FinishedGoodsTx["txType"] }
): FinishedGoodsTx {
  return {
    date: new Date("2025-01-15"),
    reference: `REF-${overrides.id}`,
    packCount: 100,
    isCancelled: false,
    ...overrides,
  };
}

describe("calculateFinishedGoods (CSCK-9)", () => {
  it("Produksi → saldo Belum Dilekati bertambah", () => {
    const txs = [makeTx({ id: "001", txType: "PRODUCTION", packCount: 200 })];
    const rows = calculateFinishedGoods(txs);

    expect(rows[0].balanceUnaffixed).toBe(200);
    expect(rows[0].balanceAffixed).toBe(0);
    expect(rows[0].productionIn).toBe(200);
  });

  it("Pelekatan → Belum Dilekati berkurang, Sudah Dilekati bertambah", () => {
    const txs = [
      makeTx({ id: "001", txType: "PRODUCTION", packCount: 200 }),
      makeTx({ id: "002", txType: "AFFIXING", packCount: 150 }),
    ];
    const rows = calculateFinishedGoods(txs);

    expect(rows[1].balanceUnaffixed).toBe(50);  // 200 - 150
    expect(rows[1].balanceAffixed).toBe(150);
    expect(rows[1].affixingOut).toBe(150);
    expect(rows[1].affixingIn).toBe(150);
  });

  it("Penjualan → Sudah Dilekati berkurang", () => {
    const txs = [
      makeTx({ id: "001", txType: "PRODUCTION", packCount: 200 }),
      makeTx({ id: "002", txType: "AFFIXING", packCount: 200 }),
      makeTx({ id: "003", txType: "SALES", packCount: 80 }),
    ];
    const rows = calculateFinishedGoods(txs);

    expect(rows[2].balanceUnaffixed).toBe(0);
    expect(rows[2].balanceAffixed).toBe(120); // 200 - 80
    expect(rows[2].salesOut).toBe(80);
  });

  it("Alur lengkap: produksi → pelekatan sebagian → penjualan → produksi lagi", () => {
    const txs = [
      makeTx({ id: "001", txType: "PRODUCTION", packCount: 500 }),
      makeTx({ id: "002", txType: "AFFIXING", packCount: 300 }),
      makeTx({ id: "003", txType: "SALES", packCount: 200 }),
      makeTx({ id: "004", txType: "PRODUCTION", packCount: 200 }),
    ];
    const rows = calculateFinishedGoods(txs);

    expect(rows[0].balanceUnaffixed).toBe(500);
    expect(rows[1].balanceUnaffixed).toBe(200); // 500 - 300
    expect(rows[1].balanceAffixed).toBe(300);
    expect(rows[2].balanceAffixed).toBe(100);   // 300 - 200
    expect(rows[3].balanceUnaffixed).toBe(400); // 200 + 200
    expect(rows[3].balanceAffixed).toBe(100);   // tidak berubah
  });

  it("Produksi cancelled tidak masuk saldo", () => {
    const txs = [
      makeTx({ id: "001", txType: "PRODUCTION", packCount: 200 }),
      makeTx({ id: "002", txType: "PRODUCTION", packCount: 999, isCancelled: true }),
      makeTx({ id: "003", txType: "PRODUCTION", packCount: 100 }),
    ];
    const rows = calculateFinishedGoods(txs);

    expect(rows[1].balanceUnaffixed).toBe(200); // tidak berubah
    expect(rows[2].balanceUnaffixed).toBe(300); // 200 + 100
  });

  it("Dengan saldo awal (opening balance)", () => {
    const txs = [makeTx({ id: "001", txType: "PRODUCTION", packCount: 100 })];
    const rows = calculateFinishedGoods(txs, 50, 30); // 50 unaffixed, 30 affixed

    expect(rows[0].balanceUnaffixed).toBe(150); // 50 + 100
    expect(rows[0].balanceAffixed).toBe(30);    // tidak berubah
  });

  it("Tanpa transaksi: array kosong", () => {
    expect(calculateFinishedGoods([])).toHaveLength(0);
  });
});

describe("validateFinishedGoodsBalance", () => {
  it("Tidak ada warning jika semua saldo positif", () => {
    const txs = [
      makeTx({ id: "001", txType: "PRODUCTION", packCount: 200 }),
      makeTx({ id: "002", txType: "AFFIXING", packCount: 100 }),
    ];
    const rows = calculateFinishedGoods(txs);
    expect(validateFinishedGoodsBalance(rows)).toHaveLength(0);
  });

  it("Cancelled transactions tidak generate warning walau saldo negatif", () => {
    const txs = [
      makeTx({ id: "001", txType: "PRODUCTION", packCount: 100, isCancelled: true }),
    ];
    const rows = calculateFinishedGoods(txs);
    // Balance tetap 0 (cancelled), jadi tidak ada warning negatif
    expect(validateFinishedGoodsBalance(rows)).toHaveLength(0);
  });
});
