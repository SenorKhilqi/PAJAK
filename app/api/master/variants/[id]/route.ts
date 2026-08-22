import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { z } from "zod";

const variantSchema = z.object({
  code: z.string().min(1),
  productType: z.enum(["SKT", "TIS"]),
  brand: z.string().min(1),
  contentPerPack: z.number().min(1),
  contentUnit: z.enum(["BATANG", "GRAM"]),
  hje: z.number().min(0),
  exciseTariff: z.number().min(0),
  isActive: z.boolean(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const variant = await db.productVariant.findUnique({
    where: { id },
  });

  if (!variant) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ data: variant });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (user?.role !== "SUPERVISOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  try {
    const json = await request.json();
    const body = variantSchema.parse(json);

    const variant = await db.productVariant.update({
      where: { id },
      data: body,
    });

    return NextResponse.json({ data: variant });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid data", details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to update variant" }, { status: 500 });
  }
}
