import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Sesi ditandatangani HMAC dan disimpan di cookie httpOnly, jadi tidak perlu
 * tabel sesi dan tidak ada query DB saat proxy memeriksa role.
 *
 * File ini bebas `next/headers` supaya aman diimpor oleh proxy.ts.
 */
export const SESSION_COOKIE = "growpath_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 2; // 2 hari acara

export type SessionRole = "admin" | "tenant";

export interface Session {
  userId: string;
  role: SessionRole;
  tenantId: string | null;
}

function sign(body: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET belum di-set di .env.local");
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export function encodeSession(session: Session): string {
  const body = Buffer.from(
    JSON.stringify({ ...session, exp: Date.now() + SESSION_MAX_AGE * 1000 }),
  ).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function decodeSession(token: string | undefined | null): Session | null {
  if (!token) return null;
  const separator = token.lastIndexOf(".");
  if (separator < 0) return null;

  const body = token.slice(0, separator);
  const given = Buffer.from(token.slice(separator + 1));
  const expected = Buffer.from(sign(body));
  // timingSafeEqual membutuhkan panjang sama; beda panjang berarti sudah pasti salah.
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    if (typeof payload.userId !== "string") return null;
    if (payload.role !== "admin" && payload.role !== "tenant") return null;
    return {
      userId: payload.userId,
      role: payload.role,
      tenantId: typeof payload.tenantId === "string" ? payload.tenantId : null,
    };
  } catch {
    return null;
  }
}
