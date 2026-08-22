/**
 * API Route: GET /api/export/excel
 *
 * Export laporan ke format Excel (.xlsx) dengan format mirip template Bea Cukai.
 *
 * Query params:
 * - type: csck1 | csck9 | csck3
 * - variantId: string
 * - dateFrom: YYYY-MM-DD (opsional)
 * - dateTo: YYYY-MM-DD (opsional)
 */
import { NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { calculateStockProduction } from "@/lib/calculations/stock-production";
import { calculateFinishedGoods, type FinishedGoodsTx } from "@/lib/calculations/finished-goods";
import { calculateExciseStamps, type ExciseStickTx } from "@/lib/calculations/excise-stamps";
import { formatDateIndo, getNamaBulan } from "@/lib/utils";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function applyHeaderStyle(cell: ExcelJS.Cell, isTitle = false) {
  cell.font = { bold: true, size: isTitle ? 12 : 10, color: { argb: "FF000000" } };
  cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  if (!isTitle) {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E1F2" } };
    cell.border = {
      top: { style: "thin" }, bottom: { style: "thin" },
      left: { style: "thin" }, right: { style: "thin" },
    };
  }
}

function applyDataStyle(cell: ExcelJS.Cell, isNum = false) {
  cell.alignment = { vertical: "middle", horizontal: isNum ? "right" : "left" };
  cell.border = {
    top: { style: "hair" }, bottom: { style: "hair" },
    left: { style: "thin" }, right: { style: "thin" },
  };
  if (isNum) {
    cell.numFmt = '#,##0';
  }
}

// ─── Export handler ───────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const type = searchParams.get("type");
  const variantId = searchParams.get("variantId");
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");

  if (!type || !variantId) {
    return new Response("Parameter type dan variantId diperlukan", { status: 400 });
  }

  // Ambil data perusahaan
  const company = await db.companyProfile.findFirst();
  const variant = await db.productVariant.findUnique({ where: { id: variantId } });

  if (!variant) {
    return new Response("Varian tidak ditemukan", { status: 404 });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CKPro System";
  workbook.created = new Date();

  const dateFilter = {
    ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
    ...(dateTo ? { lte: new Date(dateTo) } : {}),
  };

  if (type === "csck1") {
    await buildCSCK1Sheet(workbook, variant, company, dateFilter, dateFrom, dateTo);
  } else if (type === "csck9") {
    await buildCSCK9Sheet(workbook, variant, company, dateFilter, dateFrom, dateTo);
  } else if (type === "csck3") {
    await buildCSCK3Sheet(workbook, variant, company, dateFilter, dateFrom, dateTo);
  } else {
    return new Response("Tipe laporan tidak valid", { status: 400 });
  }

  const buffer = await workbook.xlsx.writeBuffer();

  const filename = `${type.toUpperCase()}_${variant.code}_${dateFrom || "all"}_${dateTo || "all"}.xlsx`;

  return new Response(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

// ─── CSCK-1 Sheet ─────────────────────────────────────────────────────────────

async function buildCSCK1Sheet(
  workbook: ExcelJS.Workbook,
  variant: Awaited<ReturnType<typeof db.productVariant.findUnique>>,
  company: Awaited<ReturnType<typeof db.companyProfile.findFirst>>,
  dateFilter: { gte?: Date; lte?: Date },
  dateFrom: string | null,
  dateTo: string | null
) {
  if (!variant) return;

  const entries = await db.productionEntry.findMany({
    where: { variantId: variant.id, document: { date: dateFilter } },
    include: { document: { select: { docNumber: true, date: true, status: true } } },
    orderBy: [{ document: { date: "asc" } }, { id: "asc" }],
  });

  const rows = calculateStockProduction(
    entries.map((e) => ({
      id: e.id, date: e.document.date, docNumber: e.document.docNumber,
      packCount: e.packCount,
      contentPerPack: parseFloat(variant.contentPerPack.toString()),
      isCancelled: e.document.status === "CANCELLED",
    }))
  );

  const ws = workbook.addWorksheet("CSCK-1", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  ws.columns = [
    { width: 5 }, { width: 12 }, { width: 30 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 20 },
  ];

  let r = 1;
  // Header perusahaan
  ws.mergeCells(r, 1, r, 7);
  const title = ws.getCell(r, 1);
  title.value = "CATATAN SEDIAAN PRODUKSI";
  applyHeaderStyle(title, true);
  r++;

  ws.mergeCells(r, 1, r, 7);
  ws.getCell(r, 1).value = company?.name ?? "—";
  ws.getCell(r, 1).font = { bold: true };
  ws.getCell(r, 1).alignment = { horizontal: "center" };
  r++;

  ws.getCell(r, 1).value = `NPPBKC: ${company?.nppbkc ?? "—"}`;
  ws.mergeCells(r, 1, r, 3);
  ws.getCell(r, 5).value = `NPWP: ${company?.npwp ?? "—"}`;
  ws.mergeCells(r, 5, r, 7);
  r++;

  ws.mergeCells(r, 1, r, 7);
  ws.getCell(r, 1).value = `Jenis: ${variant.productType} | Merek: ${variant.brand} | Isi: ${variant.contentPerPack.toString()} ${variant.contentUnit.toLowerCase()} per kemasan`;
  ws.getCell(r, 1).alignment = { horizontal: "center" };
  r++;

  if (dateFrom || dateTo) {
    ws.mergeCells(r, 1, r, 7);
    ws.getCell(r, 1).value = `Periode: ${dateFrom ? formatDateIndo(dateFrom) : "Awal"} s/d ${dateTo ? formatDateIndo(dateTo) : "Sekarang"}`;
    ws.getCell(r, 1).alignment = { horizontal: "center" };
    r++;
  }

  r++; // spacer

  // Table header
  const headers = ["No", "Tanggal", "No. Dokumen", `Produksi (${variant.contentUnit})`, `Pengemasan (${variant.contentUnit})`, `Saldo (${variant.contentUnit})`, "Keterangan"];
  headers.forEach((h, i) => {
    const cell = ws.getCell(r, i + 1);
    cell.value = h;
    applyHeaderStyle(cell);
  });
  r++;

  // Data rows
  rows.forEach((row, idx) => {
    ws.getCell(r, 1).value = idx + 1;
    ws.getCell(r, 2).value = row.date.toLocaleDateString("id-ID");
    ws.getCell(r, 3).value = row.docNumber;
    ws.getCell(r, 4).value = row.isCancelled ? 0 : row.totalContent;
    ws.getCell(r, 5).value = row.isCancelled ? 0 : row.totalContent; // produksi = pengemasan (langsung)
    ws.getCell(r, 6).value = row.runningBalance;
    ws.getCell(r, 7).value = row.isCancelled ? "DIBATALKAN" : "";

    [1, 2, 3, 7].forEach((col) => applyDataStyle(ws.getCell(r, col)));
    [4, 5, 6].forEach((col) => applyDataStyle(ws.getCell(r, col), true));

    if (row.isCancelled) {
      for (let col = 1; col <= 7; col++) {
        ws.getCell(r, col).font = { color: { argb: "FF808080" }, italic: true };
      }
    }
    r++;
  });
}

// ─── CSCK-9 Sheet ─────────────────────────────────────────────────────────────

async function buildCSCK9Sheet(
  workbook: ExcelJS.Workbook,
  variant: Awaited<ReturnType<typeof db.productVariant.findUnique>>,
  company: Awaited<ReturnType<typeof db.companyProfile.findFirst>>,
  dateFilter: { gte?: Date; lte?: Date },
  dateFrom: string | null,
  dateTo: string | null
) {
  if (!variant) return;

  const [productions, affixings, sales] = await Promise.all([
    db.productionEntry.findMany({
      where: { variantId: variant.id, document: { date: dateFilter } },
      include: { document: { select: { docNumber: true, date: true, status: true } } },
      orderBy: [{ document: { date: "asc" } }, { id: "asc" }],
    }),
    db.affixingEvent.findMany({ where: { variantId: variant.id, date: dateFilter }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
    db.salesEntry.findMany({ where: { variantId: variant.id, date: dateFilter }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
  ]);

  const txs: FinishedGoodsTx[] = [
    ...productions.map((p) => ({ id: `prod-${p.id}`, date: p.document.date, reference: p.document.docNumber, txType: "PRODUCTION" as const, packCount: p.packCount, isCancelled: p.document.status === "CANCELLED" })),
    ...affixings.map((a) => ({ id: `aff-${a.id}`, date: a.date, reference: "PELEKATAN", txType: "AFFIXING" as const, packCount: a.packCount, isCancelled: false })),
    ...sales.map((s) => ({ id: `sale-${s.id}`, date: s.date, reference: s.reference, txType: "SALES" as const, packCount: s.packCount, isCancelled: false })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  const rows = calculateFinishedGoods(txs);
  const ws = workbook.addWorksheet("CSCK-9");

  ws.columns = [{ width: 5 }, { width: 12 }, { width: 20 }, { width: 18 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }];

  let r = 1;
  ws.mergeCells(r, 1, r, 8);
  ws.getCell(r, 1).value = "CATATAN SEDIAAN BARANG KENA CUKAI SELESAI DIBUAT (CSCK-9)";
  applyHeaderStyle(ws.getCell(r, 1), true);
  r++;

  ws.mergeCells(r, 1, r, 8);
  ws.getCell(r, 1).value = `${company?.name ?? "—"} | NPPBKC: ${company?.nppbkc ?? "—"} | Merek: ${variant.brand}`;
  ws.getCell(r, 1).alignment = { horizontal: "center" };
  r += 2;

  const headers = ["No", "Tanggal", "Jenis Transaksi", "Referensi", "Kemasan Masuk", "Belum Dilekati", "Sudah Dilekati", "Keterangan"];
  headers.forEach((h, i) => { const cell = ws.getCell(r, i + 1); cell.value = h; applyHeaderStyle(cell); });
  r++;

  rows.forEach((row, idx) => {
    const txLabel = { PRODUCTION: "Produksi", AFFIXING: "Pelekatan Pita", SALES: "Penjualan" };
    ws.getCell(r, 1).value = idx + 1;
    ws.getCell(r, 2).value = row.date.toLocaleDateString("id-ID");
    ws.getCell(r, 3).value = txLabel[row.txType] ?? row.txType;
    ws.getCell(r, 4).value = row.reference;
    ws.getCell(r, 5).value = row.productionIn || row.affixingIn || row.salesOut;
    ws.getCell(r, 6).value = row.balanceUnaffixed;
    ws.getCell(r, 7).value = row.balanceAffixed;
    ws.getCell(r, 8).value = row.isCancelled ? "DIBATALKAN" : "";

    [1, 2, 3, 4, 8].forEach((col) => applyDataStyle(ws.getCell(r, col)));
    [5, 6, 7].forEach((col) => applyDataStyle(ws.getCell(r, col), true));
    r++;
  });
}

// ─── CSCK-3 Sheet ─────────────────────────────────────────────────────────────

async function buildCSCK3Sheet(
  workbook: ExcelJS.Workbook,
  variant: Awaited<ReturnType<typeof db.productVariant.findUnique>>,
  company: Awaited<ReturnType<typeof db.companyProfile.findFirst>>,
  dateFilter: { gte?: Date; lte?: Date },
  _dateFrom: string | null,
  _dateTo: string | null
) {
  if (!variant) return;

  const [stickEntries, productionEntries] = await Promise.all([
    db.exciseStickEntry.findMany({ where: { variantId: variant.id, date: dateFilter }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
    db.productionEntry.findMany({
      where: { variantId: variant.id, document: { date: dateFilter } },
      include: { document: { select: { docNumber: true, date: true, status: true } } },
      orderBy: [{ document: { date: "asc" } }, { id: "asc" }],
    }),
  ]);

  const txs: ExciseStickTx[] = [
    ...stickEntries.map((e) => ({ id: e.id, date: e.date, reference: e.reference, txType: e.entryType as ExciseStickTx["txType"], quantity: e.quantity, isCancelled: false })),
    ...productionEntries.map((e) => ({ id: `used-${e.id}`, date: e.document.date, reference: e.document.docNumber, txType: "USED" as const, quantity: e.packCount, isCancelled: e.document.status === "CANCELLED" })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  const rows = calculateExciseStamps(txs);
  const ws = workbook.addWorksheet("CSCK-3");

  ws.columns = [{ width: 5 }, { width: 12 }, { width: 20 }, { width: 20 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }];

  let r = 1;
  ws.mergeCells(r, 1, r, 8);
  ws.getCell(r, 1).value = "CATATAN SEDIAAN PITA CUKAI (CSCK-3)";
  applyHeaderStyle(ws.getCell(r, 1), true);
  r++;

  ws.mergeCells(r, 1, r, 8);
  ws.getCell(r, 1).value = `${company?.name ?? "—"} | NPPBKC: ${company?.nppbkc ?? "—"} | Merek: ${variant.brand} (${variant.code})`;
  ws.getCell(r, 1).alignment = { horizontal: "center" };
  r += 2;

  const headers = ["No", "Tanggal", "Jenis Mutasi", "Referensi", "Penerimaan (+)", "Pemakaian (-)", "Pengembalian (-)", "Saldo"];
  headers.forEach((h, i) => { const cell = ws.getCell(r, i + 1); cell.value = h; applyHeaderStyle(cell); });
  r++;

  rows.forEach((row, idx) => {
    const txLabel: Record<string, string> = { OPENING_BALANCE: "Saldo Awal", RECEIVED: "Penerimaan", USED: "Pemakaian", RETURNED: "Pengembalian" };
    ws.getCell(r, 1).value = idx + 1;
    ws.getCell(r, 2).value = row.date.toLocaleDateString("id-ID");
    ws.getCell(r, 3).value = txLabel[row.txType] ?? row.txType;
    ws.getCell(r, 4).value = row.reference;
    ws.getCell(r, 5).value = row.received || null;
    ws.getCell(r, 6).value = row.used || null;
    ws.getCell(r, 7).value = row.returned || null;
    ws.getCell(r, 8).value = row.runningBalance;

    [1, 2, 3, 4].forEach((col) => applyDataStyle(ws.getCell(r, col)));
    [5, 6, 7, 8].forEach((col) => applyDataStyle(ws.getCell(r, col), true));
    r++;
  });
}
