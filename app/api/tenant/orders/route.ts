import { desc, eq, inArray } from "drizzle-orm";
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

  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.tenantId, auth.tenantId))
    .orderBy(desc(orders.createdAt));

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
