import { and, eq } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { toTenantProduct } from "@/lib/db/mappers";
import { productCategoryEnum, products } from "@/lib/db/schema";
import { validateProduct, type ProductInput } from "@/lib/tenant-product";

function intField(body: Record<string, unknown>, key: string): number {
  const value = body[key];
  return typeof value === "number" ? value : Number.NaN;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const { id } = await params;
  const scope = and(eq(products.id, id), eq(products.tenantId, auth.tenantId));
  const existingRows = await db.select().from(products).where(scope).limit(1);
  const existing = existingRows[0];
  // Produk tenant lain tidak boleh terbaca lewat id yang ditebak.
  if (!existing) return bad("Produk tidak ditemukan.", 404);

  const input: ProductInput = {
    name: textField(body, "name"),
    description: textField(body, "description"),
    price: intField(body, "price"),
    stock: intField(body, "stock"),
    category: textField(body, "category"),
    active: body.active === true,
  };

  const error = validateProduct(input, existing);
  if (error) return bad(error);

  const rows = await db
    .update(products)
    .set({
      name: input.name,
      description: input.description,
      price: input.price,
      stock: input.stock,
      category: input.category as (typeof productCategoryEnum.enumValues)[number],
      active: input.active,
      updatedAt: new Date(),
    })
    .where(scope)
    .returning();

  return Response.json(toTenantProduct(rows[0]));
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const rows = await db
    .delete(products)
    .where(and(eq(products.id, id), eq(products.tenantId, auth.tenantId)))
    .returning({ id: products.id });

  if (rows.length === 0) return bad("Produk tidak ditemukan.", 404);
  return Response.json({ ok: true });
}
