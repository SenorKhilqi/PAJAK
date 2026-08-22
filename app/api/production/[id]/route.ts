/**
 * API Route: GET/PATCH /api/production/[id]
 *
 * GET   — Detail dokumen produksi
 * PATCH — Batalkan dokumen (soft delete dengan alasan)
 */
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

const cancelSchema = z.object({
  cancelReason: z.string().min(10, "Alasan pembatalan minimal 10 karakter"),
});

// ─── GET ──────────────────────────────────────────────────────────────────────

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/production/[id]">
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;

  const document = await db.productionDocument.findUnique({
    where: { id },
    include: {
      entries: {
        include: {
          variant: true,
        },
        orderBy: {
          variant: {
            sortOrder: "asc",
          },
        },
      },
    },
  });

  if (!document) {
    return Response.json({ error: "Dokumen tidak ditemukan" }, { status: 404 });
  }

  return Response.json({ data: document });
}

// ─── PATCH — Batalkan dokumen ─────────────────────────────────────────────────

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/production/[id]">
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Hanya SUPERVISOR yang bisa membatalkan
  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user || user.role !== "SUPERVISOR") {
    return Response.json(
      { error: "Forbidden: hanya SUPERVISOR yang bisa membatalkan dokumen" },
      { status: 403 }
    );
  }

  const { id } = await ctx.params;
  const body = await request.json();
  const parsed = cancelSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: "Validasi gagal", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const existing = await db.productionDocument.findUnique({ where: { id } });
  if (!existing) {
    return Response.json({ error: "Dokumen tidak ditemukan" }, { status: 404 });
  }

  if (existing.status === "CANCELLED") {
    return Response.json(
      { error: "Dokumen sudah dibatalkan sebelumnya" },
      { status: 400 }
    );
  }

  // Cek apakah periode sudah dikunci
  const docDate = new Date(existing.date);
  const lockedPeriod = await db.reportingPeriod.findFirst({
    where: {
      year: docDate.getFullYear(),
      month: docDate.getMonth() + 1,
      lockedAt: { not: null },
    },
  });

  if (lockedPeriod) {
    return Response.json(
      {
        error: `Periode ${docDate.getMonth() + 1}/${docDate.getFullYear()} sudah dikunci. Hubungi supervisor.`,
      },
      { status: 403 }
    );
  }

  const updated = await db.productionDocument.update({
    where: { id },
    data: {
      status: "CANCELLED",
      cancelReason: parsed.data.cancelReason,
      cancelledAt: new Date(),
      cancelledBy: session.user.id,
      updatedBy: session.user.id,
    },
  });

  return Response.json({ data: updated });
}
