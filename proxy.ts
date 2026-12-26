import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db/client";
import { tenants, users } from "@/lib/db/schema";
import {
  decodeSession,
  SESSION_COOKIE,
  type Session,
  type SessionRole,
} from "@/lib/auth/session";

const ADMIN_PATHS = [
  "/",
  "/dashboard",
  "/tenants",
  "/transactions",
  "/analytics",
  "/visitors",
  "/qr-generator",
];

function requiredRole(pathname: string): SessionRole {
  const isAdmin = ADMIN_PATHS.some((path) =>
    path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`),
  );
  return isAdmin ? "admin" : "tenant";
}

/**
 * Cookie yang masih valid secara kriptografis bisa berasal dari tenant yang
 * sudah dihapus admin — proxy ikut memastikan akun & tenant-nya masih ada.
 * Kegagalan query dianggap lolos (fail-open): halaman hanya cangkang, semua
 * data tetap dijaga route handler lewat requireRole().
 *
 * Satu query LEFT JOIN untuk kedua cek (user + tenant terhubung): tiap RTT ke
 * pooler ±200-400ms dan proxy jalan di setiap navigasi halaman.
 */
async function sessionStillValid(session: Session): Promise<boolean> {
  try {
    const rows = await db
      .select({ userId: users.id, tenantId: tenants.id })
      .from(users)
      .leftJoin(tenants, eq(tenants.userId, users.id))
      .where(eq(users.id, session.userId))
      .limit(1);
    if (!rows[0]) return false;
    if (session.role !== "tenant") return true;
    return Boolean(rows[0].tenantId);
  } catch {
    return true;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = decodeSession(request.cookies.get(SESSION_COOKIE)?.value);

  if (!session) return NextResponse.redirect(new URL("/login", request.url));
  if (!(await sessionStillValid(session))) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }
  if (session.role === requiredRole(pathname)) return NextResponse.next();

  // Sudah masuk tapi salah area — antarkan ke area miliknya, bukan ke login.
  return NextResponse.redirect(new URL(session.role === "admin" ? "/" : "/tenant", request.url));
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/tenant/:path*",
    "/tenants/:path*",
    "/transactions/:path*",
    "/analytics/:path*",
    "/visitors/:path*",
    "/qr-generator/:path*",
  ],
};
