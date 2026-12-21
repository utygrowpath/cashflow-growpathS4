import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { tenants, users } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import { setSession } from "@/lib/auth/guard";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!username || !password) {
    return Response.json({ error: "Isi username dan password." }, { status: 400 });
  }

  const rows = await db
    .select({
      id: users.id,
      role: users.role,
      passwordHash: users.passwordHash,
      tenantId: tenants.id,
    })
    .from(users)
    .leftJoin(tenants, eq(tenants.userId, users.id))
    .where(eq(users.username, username))
    .limit(1);

  const row = rows[0];
  // Pesan disatukan supaya tidak bocor apakah username terdaftar atau tidak.
  if (!row || !(await verifyPassword(password, row.passwordHash))) {
    return Response.json({ error: "Username atau password tidak sesuai." }, { status: 401 });
  }
  if (row.role === "tenant" && !row.tenantId) {
    return Response.json(
      { error: "Akun tenant ini sudah tidak aktif atau telah dihapus." },
      { status: 403 },
    );
  }

  await setSession({ userId: row.id, role: row.role, tenantId: row.tenantId });
  return Response.json({ ok: true, role: row.role });
}
