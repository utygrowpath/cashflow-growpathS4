import { desc, eq } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { orders, orderStatusEnum } from "@/lib/db/schema";

type Status = (typeof orderStatusEnum.enumValues)[number];

/**
 * Daftar pesanan tenant. Dipakai halaman Pesanan dan juga polling notifikasi
 * (F14) — karena itu ikut mengembalikan jumlah per status.
 */
export async function GET(request: Request) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const wanted = new URL(request.url).searchParams.get("status");
  const status = (orderStatusEnum.enumValues as readonly string[]).includes(wanted ?? "")
    ? (wanted as Status)
    : null;

  const rows = await db
    .select({ id: orders.id, status: orders.status, orderNumber: orders.orderNumber })
    .from(orders)
    .where(eq(orders.tenantId, auth.tenantId))
    .orderBy(desc(orders.createdAt));

  const counts = {
    menunggu: 0,
    berhasil: 0,
    ditolak: 0,
  };
  for (const row of rows) counts[row.status] += 1;

  return Response.json({
    orders: status ? rows.filter((row) => row.status === status) : rows,
    counts,
  });
}
