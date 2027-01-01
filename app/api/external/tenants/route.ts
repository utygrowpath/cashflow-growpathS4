import { asc, inArray, eq, type SQL } from "drizzle-orm";
import { bad } from "@/lib/api";
import { requireApiKey } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { toTenantProduct } from "@/lib/db/mappers";
import { products, tenants, tenantStatusEnum } from "@/lib/db/schema";

/**
 * Daftar tenant + produk untuk aplikasi lain (UTYGROWPATH_APP). Autentikasi
 * header `x-api-key` (lihat requireApiKey). Filter `?status=aktif|menunggu|
 * nonaktif` — tanpa `status`, semua status dikembalikan.
 *
 * shortcut: tanpa paginasi; jumlah tenant & produk dibatasi skala event
 * (puluhan baris). Kalau nanti dipakai di luar event, tambahkan limit+offset.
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

  const tenantRows = await db
    .select()
    .from(tenants)
    .where(where)
    // Urutan direktori: per hari, lalu nomor urut (NULL = belum di-assign, di
    // akhir — perilaku default ASC Postgres).
    .orderBy(asc(tenants.eventDay), asc(tenants.tenantNumber), asc(tenants.name));

  const productRows = tenantRows.length
    ? await db
        .select()
        .from(products)
        .where(inArray(products.tenantId, tenantRows.map((t) => t.id)))
        .orderBy(asc(products.name))
    : [];

  const productsByTenant = new Map<string, typeof productRows>();
  for (const product of productRows) {
    const list = productsByTenant.get(product.tenantId) ?? [];
    list.push(product);
    productsByTenant.set(product.tenantId, list);
  }

  return Response.json({
    tenants: tenantRows.map((tenant) => ({
      id: tenant.id,
      name: tenant.name,
      tenantNumber: tenant.tenantNumber,
      eventDay: tenant.eventDay,
      tenantType: tenant.tenantType,
      businessCategory: tenant.businessCategory,
      status: tenant.status,
      products: (productsByTenant.get(tenant.id) ?? []).map(toTenantProduct),
    })),
  });
}
