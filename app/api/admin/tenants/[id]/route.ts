import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { toTenant } from "@/lib/db/mappers";
import { clusterEnum, tenants, tenantStatusEnum } from "@/lib/db/schema";

type Cluster = (typeof clusterEnum.enumValues)[number];
type Status = (typeof tenantStatusEnum.enumValues)[number];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const patch: Partial<typeof tenants.$inferInsert> = {};
  if ("status" in body) {
    const status = textField(body, "status");
    if (!(tenantStatusEnum.enumValues as readonly string[]).includes(status)) {
      return bad("Status tenant tidak valid.");
    }
    patch.status = status as Status;
  }
  if ("cluster" in body) {
    const cluster = textField(body, "cluster");
    if (!(clusterEnum.enumValues as readonly string[]).includes(cluster)) {
      return bad("Klaster tenant tidak valid.");
    }
    patch.cluster = cluster as Cluster;
  }
  if ("paid" in body) {
    if (typeof body.paid !== "boolean") return bad("Nilai pembayaran tidak valid.");
    patch.paid = body.paid;
  }
  if ("name" in body) {
    const name = textField(body, "name");
    if (name.length < 2) return bad("Nama tenant minimal 2 karakter.");
    patch.name = name;
  }
  if ("picName" in body) {
    const picName = textField(body, "picName");
    if (picName.length < 2) return bad("Nama PIC minimal 2 karakter.");
    patch.ownerName = picName;
  }
  if ("contact" in body) {
    patch.phone = textField(body, "contact") || "-";
  }
  if ("email" in body) {
    patch.email = textField(body, "email") || null;
  }
  if (Object.keys(patch).length === 0) return bad("Tidak ada perubahan untuk disimpan.");

  const { id } = await params;
  const rows = await db
    .update(tenants)
    .set(patch)
    .where(eq(tenants.code, id))
    .returning();

  if (rows.length === 0) return bad("Tenant tidak ditemukan.", 404);
  return Response.json(toTenant(rows[0]));
}

/**
 * Hapus tenant. Relasi produk/pesanan/transaksi ikut cascade di schema;
 * `tenants.user_id` tidak, jadi lepas dulu sebelum barisnya dibuang.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const deleted = await db.transaction(async (tx) => {
    await tx.update(tenants).set({ userId: null }).where(eq(tenants.code, id));
    const rows = await tx
      .delete(tenants)
      .where(eq(tenants.code, id))
      .returning({ id: tenants.id });
    return rows.length > 0;
  });

  if (!deleted) return bad("Tenant tidak ditemukan.", 404);
  return Response.json({ ok: true });
}
