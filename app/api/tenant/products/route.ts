import { asc, eq } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { toTenantProduct } from "@/lib/db/mappers";
import { products, productCategoryEnum } from "@/lib/db/schema";
import { validateProduct, type ProductInput } from "@/lib/tenant-product";

/** Angka dari body JSON; bukan angka bulat valid → NaN (ditolak validator). */
function intField(body: Record<string, unknown>, key: string): number {
  const value = body[key];
  return typeof value === "number" ? value : Number.NaN;
}

export async function GET() {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const rows = await db
    .select()
    .from(products)
    .where(eq(products.tenantId, auth.tenantId))
    .orderBy(asc(products.name));

  return Response.json({ products: rows.map(toTenantProduct) });
}

export async function POST(request: Request) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const input: ProductInput = {
    name: textField(body, "name"),
    description: textField(body, "description"),
    price: intField(body, "price"),
    stock: intField(body, "stock"),
    category: textField(body, "category"),
    active: body.active === true,
  };

  const error = validateProduct(input);
  if (error) return bad(error);

  const rows = await db
    .insert(products)
    .values({
      tenantId: auth.tenantId,
      name: input.name,
      description: input.description,
      price: input.price,
      stock: input.stock,
      category: input.category as (typeof productCategoryEnum.enumValues)[number],
      active: input.active,
    })
    .returning();

  return Response.json(toTenantProduct(rows[0]), { status: 201 });
}
