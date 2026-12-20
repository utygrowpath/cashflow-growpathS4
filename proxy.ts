import { NextResponse, type NextRequest } from "next/server";
import { decodeSession, SESSION_COOKIE, type SessionRole } from "@/lib/auth/session";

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
 * Pemeriksaan cepat di depan pintu: cukup baca cookie yang ditandatangani,
 * tanpa query DB. Route handler tetap wajib memanggil requireRole() sendiri
 * (lihat lib/auth/guard.ts) — proxy bukan satu-satunya lapisan keamanan.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = decodeSession(request.cookies.get(SESSION_COOKIE)?.value);

  if (!session) return NextResponse.redirect(new URL("/login", request.url));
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
