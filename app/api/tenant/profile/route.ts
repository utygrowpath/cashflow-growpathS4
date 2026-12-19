import { eq } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { tenants } from "@/lib/db/schema";

/** Ubah nama penjual dan nomor telepon. Data lain (email, kategori) dari pendaftaran. */
export async function PATCH(request: Request) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const patch: Partial<typeof tenants.$inferInsert> = {};
  if ("name" in body) {
    const name = textField(body, "name");
    if (name.length < 2) return bad("Nama penjual minimal 2 karakter.");
    if (name.length > 80) return bad("Nama penjual maksimal 80 karakter.");
    patch.ownerName = name;
  }
  if ("phone" in body) {
    const phone = textField(body, "phone");
    if (phone.length > 30) return bad("Nomor telepon maksimal 30 karakter.");
    patch.phone = phone || "-";
  }
  if (Object.keys(patch).length === 0) return bad("Tidak ada perubahan untuk disimpan.");

  const rows = await db
    .update(tenants)
    .set(patch)
    .where(eq(tenants.id, auth.tenantId))
    .returning({ ownerName: tenants.ownerName, phone: tenants.phone });

  if (rows.length === 0) return bad("Tenant tidak ditemukan.", 404);
  return Response.json({ name: rows[0].ownerName, phone: rows[0].phone ?? "" });
}
