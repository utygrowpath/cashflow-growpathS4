import { asc, eq, type SQL } from "drizzle-orm";
import { bad } from "@/lib/api";
import { requireApiKey } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { tenants, tenantStatusEnum } from "@/lib/db/schema";

/**
 * Daftar tenant untuk aplikasi lain (UTYGROWPATH_APP). Autentikasi header
 * `x-api-key` (lihat requireApiKey). Filter `?status=aktif|menunggu|nonaktif`
 * — tanpa `status`, semua status dikembalikan. Produk tiap tenant diambil
 * terpisah lewat GET /api/external/tenants/[id]/products supaya response ini
 * tetap ringan.
 */
export async function GET(request: Request) {
  const auth = requireApiKey(request);
  if (!auth.ok) return auth.response;

  const status = new URL(request.url).searchParams.get("status");
  if (status && !tenantStatusEnum.enumValues.includes(status as (typeof tenantStatusEnum.enumValues)[number])) {
    return bad("Status tidak valid.");
  }
  const where: SQL | undefined = status
    ? eq(tenants.status, status as (typeof tenantStatusEnum.enumValues)[number])
    : undefined;

  const rows = await db
    .select()
    .from(tenants)
    .where(where)
    // Urutan direktori: per hari, lalu nomor urut (NULL = belum di-assign, di
    // akhir — perilaku default ASC Postgres).
    .orderBy(asc(tenants.eventDay), asc(tenants.tenantNumber), asc(tenants.name));

  return Response.json({
    tenants: rows.map((tenant) => ({
      id: tenant.id,
      name: tenant.name,
      tenantNumber: tenant.tenantNumber,
      eventDay: tenant.eventDay,
      tenantType: tenant.tenantType,
      businessCategory: tenant.businessCategory,
      status: tenant.status,
    })),
  });
}
