/**
 * API Route: GET/POST /api/production
 *
 * GET  — Daftar semua dokumen produksi (dengan filter tanggal, status)
 * POST — Buat dokumen produksi baru (setara input CK4C)
 */
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { generateDocNumber } from "@/lib/utils";

// ─── Schema Validasi ──────────────────────────────────────────────────────────

const createProductionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  notes: z.string().max(500).optional(),
  entries: z
    .array(
      z.object({
        variantId: z.string().cuid(),
        packCount: z
          .number()
          .int()
          .min(1, "Jumlah kemasan minimal 1")
          .max(9999999, "Jumlah kemasan terlalu besar"),
      })
    )
    .min(1, "Minimal 1 varian harus diisi"),
});

// ─── GET ──────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");
  const status = searchParams.get("status");
  const page = parseInt(searchParams.get("page") ?? "1");
  const pageSize = Math.min(parseInt(searchParams.get("pageSize") ?? "20"), 100);

  const where: Record<string, unknown> = {};

  if (dateFrom || dateTo) {
    where.date = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(dateTo) } : {}),
    };
  }

  if (status) {
    where.status = status;
  }

  const [total, documents] = await Promise.all([
    db.productionDocument.count({ where }),
    db.productionDocument.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        entries: {
          include: {
            variant: {
              select: {
                code: true,
                brand: true,
                productType: true,
                contentPerPack: true,
                contentUnit: true,
              },
            },
          },
        },
      },
    }),
  ]);

  return Response.json({
    data: documents,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}

// ─── POST ─────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Hanya ADMIN dan SUPERVISOR yang bisa input
  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user || (user.role !== "ADMIN" && user.role !== "SUPERVISOR")) {
    return Response.json({ error: "Forbidden: butuh role ADMIN atau SUPERVISOR" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createProductionSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: "Validasi gagal", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { date, notes, entries } = parsed.data;
  const docDate = new Date(date);

  // Validasi semua variantId valid dan aktif
  const variantIds = entries.map((e) => e.variantId);
  const variants = await db.productVariant.findMany({
    where: { id: { in: variantIds }, isActive: true },
  });

  if (variants.length !== variantIds.length) {
    return Response.json(
      { error: "Satu atau lebih varian tidak ditemukan atau tidak aktif" },
      { status: 400 }
    );
  }

  // Generate nomor dokumen (auto-increment per tahun)
  const year = docDate.getFullYear();
  const lastDoc = await db.productionDocument.findFirst({
    where: {
      docNumber: { startsWith: `CK4C-${year}-` },
    },
    orderBy: { docNumber: "desc" },
  });

  let sequence = 1;
  if (lastDoc) {
    const lastSeq = parseInt(lastDoc.docNumber.split("-").pop() ?? "0");
    sequence = lastSeq + 1;
  }

  const docNumber = generateDocNumber(year, sequence);

  // Buat dokumen dan entries dalam satu transaksi
  const document = await db.productionDocument.create({
    data: {
      docNumber,
      date: docDate,
      notes: notes ?? "",
      status: "FINAL",
      createdBy: session.user.id,
      entries: {
        create: entries.map((e) => ({
          variantId: e.variantId,
          packCount: e.packCount,
        })),
      },
    },
    include: {
      entries: {
        include: {
          variant: true,
        },
      },
    },
  });

  return Response.json({ data: document }, { status: 201 });
}
