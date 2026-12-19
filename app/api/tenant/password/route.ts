import { eq } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

export async function POST(request: Request) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const currentPassword = textField(body, "currentPassword");
  const newPassword = textField(body, "newPassword");
  const confirmation = textField(body, "confirmation");

  if (newPassword.length < 8) return bad("Password baru minimal 8 karakter.");
  if (newPassword.length > 200) return bad("Password baru maksimal 200 karakter.");
  if (newPassword !== confirmation) return bad("Konfirmasi password baru tidak sama.");
  if (newPassword === currentPassword) {
    return bad("Password baru harus berbeda dari password saat ini.");
  }

  const rows = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, auth.user.id))
    .limit(1);
  if (!rows[0]) return bad("Sesi tidak valid.", 401);

  if (!(await verifyPassword(currentPassword, rows[0].passwordHash))) {
    return bad("Password saat ini salah.");
  }

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(newPassword) })
    .where(eq(users.id, auth.user.id));

  return Response.json({ ok: true });
}
