/**
 * Dashboard — Halaman ringkasan saldo & tren produksi
 *
 * Server Component: query berat dijalankan di server
 */
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { formatNumber, formatDateShort, getNamaBulan } from "@/lib/utils";
import { calculateStockProduction } from "@/lib/calculations/stock-production";
import { calculateFinishedGoods } from "@/lib/calculations/finished-goods";
import { calculateExciseStamps } from "@/lib/calculations/excise-stamps";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

async function getDashboardData() {
  const variants = await db.productVariant.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });

  // Hitung saldo terkini untuk setiap varian
  const variantSummaries = await Promise.all(
    variants.map(async (variant) => {
      // CSCK-1: saldo produksi
      const productionEntries = await db.productionEntry.findMany({
        where: { variantId: variant.id },
        include: {
          document: { select: { docNumber: true, date: true, status: true } },
        },
        orderBy: [{ document: { date: "asc" } }, { id: "asc" }],
      });

      const prodRows = calculateStockProduction(
        productionEntries.map((e) => ({
          id: e.id,
          date: e.document.date,
          docNumber: e.document.docNumber,
          packCount: e.packCount,
          contentPerPack: parseFloat(variant.contentPerPack.toString()),
          isCancelled: e.document.status === "CANCELLED",
        }))
      );

      // CSCK-9: saldo barang jadi
      const [affixings, sales] = await Promise.all([
        db.affixingEvent.findMany({ where: { variantId: variant.id }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
        db.salesEntry.findMany({ where: { variantId: variant.id }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
      ]);

      const finishedTxs = [
        ...productionEntries.map((e) => ({
          id: `prod-${e.id}`, date: e.document.date, reference: e.document.docNumber,
          txType: "PRODUCTION" as const, packCount: e.packCount, isCancelled: e.document.status === "CANCELLED",
        })),
        ...affixings.map((a) => ({
          id: `aff-${a.id}`, date: a.date, reference: "LEKAT",
          txType: "AFFIXING" as const, packCount: a.packCount, isCancelled: false,
        })),
        ...sales.map((s) => ({
          id: `sale-${s.id}`, date: s.date, reference: s.reference,
          txType: "SALES" as const, packCount: s.packCount, isCancelled: false,
        })),
      ].sort((a, b) => a.date.getTime() - b.date.getTime());

      const finishedRows = calculateFinishedGoods(finishedTxs);
      const lastFinished = finishedRows[finishedRows.length - 1];

      // CSCK-3: saldo pita cukai
      const stickEntries = await db.exciseStickEntry.findMany({
        where: { variantId: variant.id },
        orderBy: [{ date: "asc" }, { id: "asc" }],
      });

      const stickTxs = [
        ...stickEntries.map((e) => ({
          id: e.id, date: e.date, reference: e.reference,
          txType: e.entryType as "OPENING_BALANCE" | "RECEIVED" | "RETURNED",
          quantity: e.quantity, isCancelled: false,
        })),
        ...productionEntries.map((e) => ({
          id: `used-${e.id}`, date: e.document.date, reference: e.document.docNumber,
          txType: "USED" as const, quantity: e.packCount, isCancelled: e.document.status === "CANCELLED",
        })),
      ].sort((a, b) => a.date.getTime() - b.date.getTime());

      const stickRows = calculateExciseStamps(stickTxs);
      const currentStickBalance = stickRows.length > 0 ? stickRows[stickRows.length - 1].runningBalance : 0;
      const currentProdBalance = prodRows.length > 0 ? prodRows[prodRows.length - 1].runningBalance : 0;

      return {
        variant,
        prodBalance: currentProdBalance,
        unaffixedBalance: lastFinished?.balanceUnaffixed ?? 0,
        affixedBalance: lastFinished?.balanceAffixed ?? 0,
        stampBalance: currentStickBalance,
      };
    })
  );

  // Ambil transaksi produksi 6 bulan terakhir untuk grafik
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);

  const recentDocs = await db.productionDocument.findMany({
    where: { date: { gte: sixMonthsAgo }, status: { not: "CANCELLED" } },
    include: { entries: true },
    orderBy: { date: "asc" },
  });

  // Hitung total kemasan per bulan
  const monthlyMap = new Map<string, number>();
  for (const doc of recentDocs) {
    const monthKey = `${doc.date.getFullYear()}-${String(doc.date.getMonth() + 1).padStart(2, "0")}`;
    const totalPacks = doc.entries.reduce((s, e) => s + e.packCount, 0);
    monthlyMap.set(monthKey, (monthlyMap.get(monthKey) ?? 0) + totalPacks);
  }

  // 5 transaksi terakhir
  const recentActivity = await db.productionDocument.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
    include: { entries: { select: { packCount: true } } },
  });

  return { variantSummaries, monthlyData: Object.fromEntries(monthlyMap), recentActivity };
}

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const { variantSummaries, monthlyData, recentActivity } = await getDashboardData();

  const statusLabel: Record<string, { label: string; className: string }> = {
    FINAL: { label: "Final", className: "badge-green" },
    DRAFT: { label: "Draft", className: "badge-yellow" },
    CANCELLED: { label: "Dibatalkan", className: "badge-red" },
  };

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-[hsl(var(--muted-foreground))] text-sm mt-1">
          Ringkasan saldo terkini semua kartu stok — {new Date().toLocaleDateString("id-ID", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </p>
      </div>

      {/* Saldo Cards per Varian */}
      <div className="grid gap-4">
        {variantSummaries.map(({ variant, prodBalance, unaffixedBalance, affixedBalance, stampBalance }) => (
          <div key={variant.id} className="glass-card p-5">
            {/* Variant header */}
            <div className="flex items-center gap-3 mb-4">
              <span className={`badge ${variant.productType === "SKT" ? "badge-blue" : "badge-green"}`}>
                {variant.productType}
              </span>
              <h2 className="font-semibold text-white">{variant.brand}</h2>
              <span className="text-[hsl(var(--muted-foreground))] text-sm">
                {formatNumber(parseFloat(variant.contentPerPack.toString()))} {variant.contentUnit.toLowerCase()} / kemasan
              </span>
              <span className="text-[hsl(var(--muted-foreground))] text-xs ml-auto font-mono">{variant.code}</span>
            </div>

            {/* 4 saldo boxes */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <SaldoBox label="Stok Produksi (CSCK-1)" value={prodBalance}
                unit={variant.contentUnit.toLowerCase()} color="blue" />
              <SaldoBox label="Belum Dilekati (CSCK-9)" value={unaffixedBalance}
                unit="kemasan" color="yellow" />
              <SaldoBox label="Sudah Dilekati (CSCK-9)" value={affixedBalance}
                unit="kemasan" color="green" />
              <SaldoBox label="Pita Cukai (CSCK-3)" value={stampBalance}
                unit="pita" color="purple" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly production summary */}
        <div className="glass-card p-5">
          <h3 className="font-semibold text-white mb-4">Tren Produksi (6 Bulan Terakhir)</h3>
          <MonthlyChart data={monthlyData} />
        </div>

        {/* Recent activity */}
        <div className="glass-card p-5">
          <h3 className="font-semibold text-white mb-4">Transaksi Terakhir</h3>
          <div className="space-y-2">
            {recentActivity.length === 0 ? (
              <p className="text-[hsl(var(--muted-foreground))] text-sm">Belum ada transaksi.</p>
            ) : (
              recentActivity.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between py-2 border-b border-[hsl(var(--border))] last:border-0">
                  <div>
                    <div className="text-sm font-mono text-white">{doc.docNumber}</div>
                    <div className="text-xs text-[hsl(var(--muted-foreground))]">
                      {formatDateShort(doc.date)} · {doc.entries.reduce((s, e) => s + e.packCount, 0).toLocaleString("id-ID")} kemasan
                    </div>
                  </div>
                  <span className={`badge ${statusLabel[doc.status]?.className ?? "badge-gray"}`}>
                    {statusLabel[doc.status]?.label ?? doc.status}
                  </span>
                </div>
              ))
            )}
          </div>
          <a href="/production" className="block mt-4 text-center text-sm text-blue-400 hover:text-blue-300 transition-colors">
            Lihat semua transaksi →
          </a>
        </div>
      </div>
    </div>
  );
}

function SaldoBox({ label, value, unit, color }: {
  label: string; value: number; unit: string;
  color: "blue" | "green" | "yellow" | "purple";
}) {
  const colors = {
    blue: "border-blue-500/20 bg-blue-500/5",
    green: "border-green-500/20 bg-green-500/5",
    yellow: "border-yellow-500/20 bg-yellow-500/5",
    purple: "border-purple-500/20 bg-purple-500/5",
  };
  const textColors = {
    blue: "text-blue-400", green: "text-green-400",
    yellow: "text-yellow-400", purple: "text-purple-400",
  };

  return (
    <div className={`rounded-lg border p-3 ${colors[color]}`}>
      <div className="text-xs text-[hsl(var(--muted-foreground))] mb-2 leading-tight">{label}</div>
      <div className={`text-xl font-bold font-mono ${textColors[color]} ${value < 0 ? "text-red-400" : ""}`}>
        {formatNumber(value)}
      </div>
      <div className="text-xs text-[hsl(var(--muted-foreground))]">{unit}</div>
    </div>
  );
}

function MonthlyChart({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).sort(([a], [b]) => a.localeCompare(b)).slice(-6);
  if (entries.length === 0) {
    return <p className="text-[hsl(var(--muted-foreground))] text-sm">Belum ada data produksi.</p>;
  }

  const maxVal = Math.max(...entries.map(([, v]) => v), 1);

  return (
    <div className="space-y-3">
      {entries.map(([key, value]) => {
        const [year, month] = key.split("-");
        const label = `${getNamaBulan(parseInt(month))} ${year}`;
        const pct = (value / maxVal) * 100;
        return (
          <div key={key} className="flex items-center gap-3">
            <div className="text-xs text-[hsl(var(--muted-foreground))] w-24 shrink-0">{label}</div>
            <div className="flex-1 bg-[hsl(var(--muted))] rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="text-xs font-mono text-white w-20 text-right shrink-0">
              {formatNumber(value)} pcs
            </div>
          </div>
        );
      })}
    </div>
  );
}
