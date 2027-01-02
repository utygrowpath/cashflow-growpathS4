import { and, eq } from "drizzle-orm";
import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { tenants, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";

/**
 * Reset password akun login tenant oleh Admin (tanpa password lama).
 * Parameter `[id]` adalah kode tenant (`TNT-xxx`), konsisten dengan
 * `/api/admin/tenants/[id]`.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const newPassword = textField(body, "newPassword");
  if (newPassword.length < 8) return bad("Password baru minimal 8 karakter.");
  if (newPassword.length > 200) return bad("Password baru maksimal 200 karakter.");

  const { id } = await params;
  const tenantRows = await db
    .select({ id: tenants.id, userId: tenants.userId })
    .from(tenants)
    .where(eq(tenants.code, id))
    .limit(1);

  if (tenantRows.length === 0) return bad("Tenant tidak ditemukan.", 404);
  const { userId } = tenantRows[0];
  if (!userId) return bad("Tenant ini belum memiliki akun login.", 400);

  const passwordHash = await hashPassword(newPassword);
  const updated = await db
    .update(users)
    .set({ passwordHash })
    .where(and(eq(users.id, userId), eq(users.role, "tenant")))
    .returning({ id: users.id });

  if (updated.length === 0) {
    return bad("Akun login tenant tidak ditemukan.", 404);
  }

  return Response.json({ ok: true });
}
