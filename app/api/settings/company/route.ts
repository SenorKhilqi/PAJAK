/**
 * API Route: GET/PUT /api/settings/company
 */
import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

const SINGLETON_ID = "company-profile-singleton";

const updateSchema = z.object({
  name: z.string().min(1).max(200),
  nppbkc: z.string().min(1).max(50),
  npwp: z.string().min(1).max(30),
  address: z.string().min(1).max(500),
  city: z.string().max(100).optional().default(""),
  phone: z.string().max(50).optional().default(""),
});

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const profile = await db.companyProfile.findFirst();
  return Response.json({ data: profile });
}

export async function PUT(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user || user.role !== "SUPERVISOR") {
    return Response.json({ error: "Hanya SUPERVISOR yang dapat mengubah data perusahaan" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Validasi gagal", details: parsed.error.flatten() }, { status: 400 });

  const profile = await db.companyProfile.upsert({
    where: { id: SINGLETON_ID },
    update: { ...parsed.data, updatedBy: session.user.id },
    create: { id: SINGLETON_ID, ...parsed.data, updatedBy: session.user.id },
  });

  return Response.json({ data: profile });
}
