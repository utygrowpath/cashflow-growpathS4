import { asc, eq } from "drizzle-orm";
import { bad } from "@/lib/api";
import { db } from "@/lib/db/client";
import { toTenantProduct } from "@/lib/db/mappers";
import { products, tenants } from "@/lib/db/schema";

/**
 * Menu publik per tenant — tidak butuh sesi. Daftar produk dikirim lengkap
 * (termasuk yang nonaktif/habis) supaya halaman bisa membedakan "tenant belum
 * punya menu" dan "menu sedang tidak tersedia"; penyaringan tetap di klien.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const tenantRows = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);
  const tenant = tenantRows[0];
  if (!tenant) return bad("Menu tenant tidak ditemukan.", 404);
  if (tenant.status !== "aktif") {
    return bad("Menu ini belum tersedia untuk pembeli. Silakan coba lagi nanti.", 404);
  }

  const productRows = await db
    .select()
    .from(products)
    .where(eq(products.tenantId, tenant.id))
    .orderBy(asc(products.name));

  return Response.json({
    tenantName: tenant.name,
    tenantNumber: tenant.tenantNumber,
    products: productRows.map(toTenantProduct),
  });
}
