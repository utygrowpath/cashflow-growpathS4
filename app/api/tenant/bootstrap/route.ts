import { asc, desc, eq, inArray } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import {
  toTenantOrder,
  toTenantOrderItem,
  toTenantProduct,
  toTenantTransaction,
} from "@/lib/db/mappers";
import { orderItems, orders, products, tenantTransactions, tenants } from "@/lib/db/schema";
import { getReceiptUrl } from "@/lib/storage/b2";
import type { TenantOrderItem } from "@/lib/tenant-preview";

/**
 * Satu pintu untuk memuat seluruh data tenant: profil, produk, pesanan, dan
 * transaksi. Halaman mana pun hanya butuh snapshot ini sekali.
 */
export async function GET() {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;
  const tenantId = auth.tenantId;

  const [tenantRows, productRows, orderRows, txRows] = await Promise.all([
    db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1),
    db.select().from(products).where(eq(products.tenantId, tenantId)).orderBy(asc(products.name)),
    db.select().from(orders).where(eq(orders.tenantId, tenantId)).orderBy(desc(orders.createdAt)),
    db
      .select()
      .from(tenantTransactions)
      .where(eq(tenantTransactions.tenantId, tenantId))
      .orderBy(desc(tenantTransactions.createdAt)),
  ]);

  const tenant = tenantRows[0];
  if (!tenant) return Response.json({ error: "Tenant tidak ditemukan." }, { status: 404 });

  const orderIds = orderRows.map((row) => row.id);
  const itemRows = orderIds.length
    ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
    : [];

  const itemsByOrder = new Map<string, TenantOrderItem[]>();
  for (const row of itemRows) {
    const list = itemsByOrder.get(row.orderId) ?? [];
    list.push(toTenantOrderItem(row));
    itemsByOrder.set(row.orderId, list);
  }

  // Presigned URL hanya dibuat untuk baris yang benar-benar punya berkas.
  const receiptKeys = txRows
    .map((row) => row.receiptKey)
    .filter((key): key is string => Boolean(key));
  const receiptUrls = new Map<string, string>();
  await Promise.all(
    receiptKeys.map(async (key) => {
      try {
        receiptUrls.set(key, await getReceiptUrl(key));
      } catch {
        // B2 sedang tidak terjangkau: transaksi tetap tampil tanpa tautan berkas.
      }
    }),
  );

  return Response.json({
    slug: tenant.slug,
    tenantName: tenant.name,
    sellerName: tenant.ownerName,
    booth: tenant.boothCode ?? "",
    status: tenant.status,
    tenantNumber: tenant.tenantNumber ?? null,
    email: auth.user.email,
    phone: tenant.phone ?? "",
    businessCategory: tenant.businessCategory ?? "",
    joinedAt: tenant.createdAt.toISOString(),
    products: productRows.map(toTenantProduct),
    orders: orderRows.map((row) => toTenantOrder(row, itemsByOrder.get(row.id) ?? [])),
    transactions: txRows.map((row) =>
      toTenantTransaction(
        row,
        row.orderId ? itemsByOrder.get(row.orderId) : undefined,
        row.receiptKey ? receiptUrls.get(row.receiptKey) : undefined,
      ),
    ),
  });
}
