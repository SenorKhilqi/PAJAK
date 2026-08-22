/**
 * API Route: GET /api/master/variants
 * GET list semua varian produk aktif
 */
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const includeInactive = request.nextUrl.searchParams.get("includeInactive") === "true";

  const variants = await db.productVariant.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: { sortOrder: "asc" },
  });

  return Response.json({ data: variants });
}
