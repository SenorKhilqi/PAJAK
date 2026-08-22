/**
 * proxy.ts — Next.js 16 Proxy (pengganti middleware)
 *
 * Melindungi semua route yang butuh autentikasi.
 * Proxy berjalan di Node.js runtime (bukan Edge) sehingga better-auth bisa dipakai.
 *
 * Referensi: https://nextjs.org/docs/app/api-reference/file-conventions/proxy
 */
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Biarkan request auth API lewat tanpa cek session
  if (pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  // Halaman login tidak perlu auth
  if (pathname === "/login") {
    const session = await auth.api.getSession({ headers: request.headers });
    if (session) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  // Semua route lain: cek session
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
