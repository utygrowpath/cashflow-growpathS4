import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { tenants, users } from "@/lib/db/schema";
import {
  decodeSession,
  encodeSession,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  type Session,
  type SessionRole,
} from "./session";

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return decodeSession(store.get(SESSION_COOKIE)?.value);
}

export async function setSession(session: Session): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, encodeSession(session), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export interface Authenticated {
  ok: true;
  session: Session;
  user: { id: string; role: SessionRole; username: string; email: string };
  tenantId: string | null;
}

export type AuthResult = Authenticated | { ok: false; response: Response };

const unauthorized = (message: string, status: 401 | 403) =>
  Response.json({ error: message }, { status });

/**
 * Penjaga untuk route handler. Cookie ditandatangani, tapi tetap dicocokkan ke
 * DB supaya peran tidak bisa basi — proxy.ts hanya pemeriksaan cepat, ini
 * pemeriksaan yang sesungguhnya.
 */
export async function requireRole(role: SessionRole): Promise<AuthResult> {
  const session = await getSession();
  if (!session || session.role !== role) return { ok: false, response: unauthorized("Belum masuk.", 401) };

  const rows = await db
    .select({
      id: users.id,
      role: users.role,
      username: users.username,
      email: users.email,
      tenantId: tenants.id,
    })
    .from(users)
    .leftJoin(tenants, eq(tenants.userId, users.id))
    .where(eq(users.id, session.userId))
    .limit(1);

  const row = rows[0];
  if (!row || row.role !== role) {
    return { ok: false, response: unauthorized("Sesi tidak valid.", 401) };
  }
  if (role === "tenant" && !row.tenantId) {
    await clearSession();
    return { ok: false, response: unauthorized("Akun tenant sudah tidak aktif atau telah dihapus.", 401) };
  }

  return {
    ok: true,
    session,
    user: { id: row.id, role: row.role, username: row.username, email: row.email },
    tenantId: row.tenantId,
  };
}

/**
 * Penjaga untuk route milik tenant. `requireRole("tenant")` sudah menolak akun
 * tanpa baris tenants, jadi `tenantId` di sini pasti terisi — hanya TS yang
 * tidak bisa menyimpulkannya.
 */
export async function requireTenant(): Promise<
  { ok: true; user: Authenticated["user"]; tenantId: string } | { ok: false; response: Response }
> {
  const auth = await requireRole("tenant");
  if (!auth.ok) return auth;
  return { ok: true, user: auth.user, tenantId: auth.tenantId! };
}

/**
 * Penjaga untuk API eksternal (aplikasi lain, mis. UTYGROWPATH_APP): cocokkan
 * header `x-api-key` ke UTYGROWPATH_API_KEY dengan perbandingan waktu-konstan.
 * Fail-closed — tanpa key di server, tidak ada yang bisa memanggil.
 */
export function requireApiKey(
  request: Request,
): { ok: true } | { ok: false; response: Response } {
  const expected = process.env.UTYGROWPATH_API_KEY;
  if (!expected) {
    return {
      ok: false,
      response: Response.json(
        { error: "API key belum dikonfigurasi di server." },
        { status: 503 },
      ),
    };
  }
  const given = request.headers.get("x-api-key") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  // timingSafeEqual butuh panjang sama; beda panjang = sudah pasti salah.
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return {
      ok: false,
      response: Response.json({ error: "API key tidak valid." }, { status: 401 }),
    };
  }
  return { ok: true };
}
