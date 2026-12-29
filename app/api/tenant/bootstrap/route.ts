import { asc, desc, eq, sql } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { toTenantProduct, toTenantTransaction } from "@/lib/db/mappers";
import { products, tenantTransactions, tenants } from "@/lib/db/schema";

export async function GET() {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;
  const tenantId = auth.tenantId;

  const [tenantRows, summaryRows, recentTxRows, productRows] = await Promise.all([
    db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1),
    db.execute(sql`
      SELECT
        CAST(COALESCE(SUM(amount) FILTER (WHERE status = 'tercatat' AND type = 'pemasukan'), 0) AS bigint) AS income,
        CAST(COALESCE(SUM(amount) FILTER (WHERE status = 'tercatat' AND type = 'pengeluaran'), 0) AS bigint) AS expense,
        CAST(COUNT(*) FILTER (WHERE status = 'tercatat') AS integer) AS active_transactions
      FROM tenant_transactions
      WHERE tenant_id = ${tenantId}
    `),
    db
      .select()
      .from(tenantTransactions)
      .where(eq(tenantTransactions.tenantId, tenantId))
      .orderBy(desc(tenantTransactions.createdAt), desc(tenantTransactions.id))
      .limit(3),
    db.select().from(products).where(eq(products.tenantId, tenantId)).orderBy(asc(products.name)),
  ]);

  const tenant = tenantRows[0];
  if (!tenant) return Response.json({ error: "Tenant tidak ditemukan." }, { status: 404 });

  const summary = (summaryRows as unknown as Array<{ income: string | number; expense: string | number; active_transactions: number }>)[0];
  const income = Number(summary?.income ?? 0);
  const expense = Number(summary?.expense ?? 0);
  const activeTransactions = Number(summary?.active_transactions ?? 0);
  const activeProducts = productRows.filter((p) => p.active && p.stock > 0).length;

  return Response.json({
    slug: tenant.slug,
    tenantName: tenant.name,
    sellerName: tenant.ownerName,
    booth: tenant.boothCode ?? "",
    status: tenant.status,
    tenantNumber: tenant.tenantNumber ?? null,
    eventDay: tenant.eventDay ?? null,
    email: auth.user.email,
    phone: tenant.phone ?? "",
    businessCategory: tenant.businessCategory ?? "",
    joinedAt: tenant.createdAt.toISOString(),
    summary: {
      income,
      expense,
      balance: income - expense,
      activeProducts,
      activeTransactions,
    },
    products: productRows.map(toTenantProduct),
    latestTransactions: recentTxRows.map((row) => toTenantTransaction(row)),
  });
}
