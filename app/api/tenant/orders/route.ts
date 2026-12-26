import { desc, eq } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { toTenantOrder, toTenantOrderItem } from "@/lib/db/mappers";
import { orderItems, orders, orderStatusEnum } from "@/lib/db/schema";
import type { TenantOrderItem } from "@/lib/tenant-preview";

type Status = (typeof orderStatusEnum.enumValues)[number];

export async function GET(request: Request) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const wanted = new URL(request.url).searchParams.get("status");
  const status = (orderStatusEnum.enumValues as readonly string[]).includes(wanted ?? "")
    ? (wanted as Status)
    : null;

  // Satu query untuk orders + itemnya (LEFT JOIN) — RTT ke pooler ±200-400ms
  // per query, jadi memisahnya jadi dua query berurutan menggandakan latency.
  const joinedRows = await db
    .select({ order: orders, item: orderItems })
    .from(orders)
    .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(eq(orders.tenantId, auth.tenantId))
    .orderBy(desc(orders.createdAt));

  const orderRows: (typeof orders.$inferSelect)[] = [];
  const seenOrderIds = new Set<string>();
  const itemsByOrder = new Map<string, TenantOrderItem[]>();
  for (const row of joinedRows) {
    if (!seenOrderIds.has(row.order.id)) {
      seenOrderIds.add(row.order.id);
      orderRows.push(row.order);
    }
    if (row.item) {
      const list = itemsByOrder.get(row.order.id) ?? [];
      list.push(toTenantOrderItem(row.item));
      itemsByOrder.set(row.order.id, list);
    }
  }

  const mappedOrders = orderRows.map((row) =>
    toTenantOrder(row, itemsByOrder.get(row.id) ?? []),
  );

  const counts = {
    semua: mappedOrders.length,
    menunggu: mappedOrders.filter((o) => o.status === "menunggu").length,
    berhasil: mappedOrders.filter((o) => o.status === "berhasil").length,
    ditolak: mappedOrders.filter((o) => o.status === "ditolak").length,
  };

  const filtered = status ? mappedOrders.filter((o) => o.status === status) : mappedOrders;

  return Response.json({
    orders: filtered,
    counts,
  });
}
