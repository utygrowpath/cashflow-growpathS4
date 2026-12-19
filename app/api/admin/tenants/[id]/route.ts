import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { pgError } from "@/lib/db/errors";
import { toTenant } from "@/lib/db/mappers";
import { clusterEnum, tenants, tenantStatusEnum, tenantTypeEnum, users } from "@/lib/db/schema";

type Cluster = (typeof clusterEnum.enumValues)[number];
type Status = (typeof tenantStatusEnum.enumValues)[number];
type TenantType = (typeof tenantTypeEnum.enumValues)[number];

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
  if ("tenantNumber" in body) {
    const tenantNumber = body.tenantNumber;
    if (tenantNumber !== null && (typeof tenantNumber !== "number" || !Number.isSafeInteger(tenantNumber) || tenantNumber < 1)) {
      return bad("Nomor tenant harus berupa bilangan bulat positif.");
    }
    patch.tenantNumber = tenantNumber as number | null;
  }
  if ("tenantType" in body) {
    const tenantType = textField(body, "tenantType");
    if (!(tenantTypeEnum.enumValues as readonly string[]).includes(tenantType)) {
      return bad("Jenis tenant tidak valid.");
    }
    patch.tenantType = tenantType as TenantType;

    if (tenantType === "kwu") {
      const npm = textField(body, "npm");
      const prodi = textField(body, "prodi");
      if (npm.length < 2 || prodi.length < 2) {
        return bad("Lengkapi NPM dan program studi untuk Tenant KWU.");
      }
      patch.npm = npm;
      patch.prodi = prodi;
    } else {
      patch.npm = null;
      patch.prodi = null;
    }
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
  let rows;
  try {
    rows = await db
      .update(tenants)
      .set(patch)
      .where(eq(tenants.code, id))
      .returning();
  } catch (error) {
    if (pgError(error).constraint === "tenants_tenant_number_unique") {
      return bad("Nomor tenant sudah dipakai tenant lain.", 409);
    }
    throw error;
  }

  if (rows.length === 0) return bad("Tenant tidak ditemukan.", 404);
  const [updated] = rows;
  const accountRows = updated.userId
    ? await db.select({ username: users.username }).from(users).where(eq(users.id, updated.userId)).limit(1)
    : [];
  return Response.json(toTenant(updated, accountRows[0]?.username));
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
