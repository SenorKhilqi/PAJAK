/**
 * API Route: GET, POST /api/master/variants
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { z } from "zod";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const includeInactive = request.nextUrl.searchParams.get("includeInactive") === "true";

  const variants = await db.productVariant.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json({ data: variants });
}

const variantSchema = z.object({
  code: z.string().min(1),
  productType: z.enum(["SKT", "TIS"]),
  brand: z.string().min(1),
  contentPerPack: z.number().min(1),
  contentUnit: z.enum(["BATANG", "GRAM"]),
  hje: z.number().min(0),
  exciseTariff: z.number().min(0),
  isActive: z.boolean().default(true),
});

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (user?.role !== "SUPERVISOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const json = await request.json();
    const body = variantSchema.parse(json);

    // Get max sortOrder
    const maxSort = await db.productVariant.aggregate({
      _max: { sortOrder: true },
    });
    const nextSortOrder = (maxSort._max.sortOrder ?? 0) + 1;

    const variant = await db.productVariant.create({
      data: {
        ...body,
        sortOrder: nextSortOrder,
      },
    });

    return NextResponse.json({ data: variant }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid data", details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create variant" }, { status: 500 });
  }
}
