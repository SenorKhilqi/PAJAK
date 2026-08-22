/**
 * better-auth configuration untuk CKPro
 *
 * Fitur yang diaktifkan:
 * - Email & password authentication (internal, bukan OAuth)
 * - Session management
 * - Prisma adapter untuk persistence ke PostgreSQL
 */
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "@/lib/db";

export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),

  emailAndPassword: {
    enabled: true,
    // Nonaktifkan self-registration — user hanya bisa dibuat oleh admin
    autoSignIn: true,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 hari
    updateAge: 60 * 60 * 24,     // refresh setiap 24 jam
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // cache 5 menit untuk performa
    },
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: "VIEWER",
        input: false, // tidak bisa diset dari client — hanya admin lewat API
      },
    },
  },

  trustedOrigins: [process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"],
});

export type Session = typeof auth.$Infer.Session;
export type AuthUser = typeof auth.$Infer.Session.user;
