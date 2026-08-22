/**
 * API Route: /api/auth/[...all]
 * Handler untuk semua request better-auth
 */
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
