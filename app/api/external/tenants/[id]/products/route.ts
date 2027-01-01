import { asc, eq } from "drizzle-orm";
import { bad } from "@/lib/api";
import { requireApiKey } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { toTenantProduct } from "@/lib/db/mappers";
import { products, tenants } from "@/lib/db/schema";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Produk milik satu tenant (id dari GET /api/external/tenants) untuk
 * aplikasi lain (UTYGROWPATH_APP). Autentikasi header `x-api-key`. Daftar
 * tenant sengaja tidak menempel produk — konsumen memanggil endpoint ini
 * per tenant yang ditampilkan, supaya daftar utama tetap ringan.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = requireApiKey(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!UUID_RE.test(id)) return bad("Tenant tidak ditemukan.", 404);

  const tenantRows = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.id, id))
    .limit(1);
  if (!tenantRows[0]) return bad("Tenant tidak ditemukan.", 404);

  const rows = await db
    .select()
    .from(products)
    .where(eq(products.tenantId, id))
    .orderBy(asc(products.name));

  return Response.json({ products: rows.map(toTenantProduct) });
}
