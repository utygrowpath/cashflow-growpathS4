import { and, eq, sql } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { orderItems, orders, products } from "@/lib/db/schema";

/** Pesanan sudah pernah diproses (atau bukan milik tenant ini). */
class AlreadyHandled extends Error {}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const reason = textField(body, "rejectionReason");
  if (reason.length < 3) return bad("Alasan penolakan minimal 3 karakter.");
  if (reason.length > 240) return bad("Alasan penolakan maksimal 240 karakter.");

  const { id } = await params;

  try {
    await db.transaction(async (tx) => {
      // Syarat `menunggu` di WHERE membuat penolakan ganda gagal di DB,
      // bukan hanya dicek di klien.
      const rows = await tx
        .update(orders)
        .set({ status: "ditolak", rejectionReason: reason, validatedAt: new Date() })
        .where(
          and(
            eq(orders.id, id),
            eq(orders.tenantId, auth.tenantId),
            eq(orders.status, "menunggu"),
          ),
        )
        .returning({ id: orders.id });

      if (rows.length === 0) throw new AlreadyHandled();

      // Stok sudah dipotong saat pesanan dibuat — kembalikan supaya barang
      // yang tidak jadi terjual tidak hilang dari katalog.
      const items = await tx
        .select({ productId: orderItems.productId, quantity: orderItems.quantity })
        .from(orderItems)
        .where(eq(orderItems.orderId, rows[0].id));
      for (const item of items) {
        if (!item.productId) continue;
        await tx
          .update(products)
          .set({ stock: sql`${products.stock} + ${item.quantity}` })
          .where(eq(products.id, item.productId));
      }
    });
  } catch (error) {
    if (error instanceof AlreadyHandled) {
      return bad("Pesanan sudah diproses. Muat ulang untuk melihat status terbarunya.", 409);
    }
    throw error;
  }

  return Response.json({ ok: true });
}
