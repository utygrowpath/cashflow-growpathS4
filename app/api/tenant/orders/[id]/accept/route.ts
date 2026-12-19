import { and, eq } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { bad } from "@/lib/api";
import { db } from "@/lib/db/client";
import { isUniqueViolation } from "@/lib/db/errors";
import { orders, tenantTransactions } from "@/lib/db/schema";

/** Pesanan sudah pernah diproses (atau bukan milik tenant ini). */
class AlreadyHandled extends Error {}

/**
 * Terima pesanan dan catat pemasukannya dalam SATU transaksi DB:
 * kalau pencatatan gagal, status pesanan ikut kembali ke `menunggu`.
 * Index parsial `uq_tenant_tx_income_per_order` menjamin satu pemasukan per pesanan.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireTenant();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  try {
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(orders)
        .set({ status: "berhasil", validatedAt: new Date() })
        .where(
          and(
            eq(orders.id, id),
            eq(orders.tenantId, auth.tenantId),
            eq(orders.status, "menunggu"),
          ),
        )
        .returning({ orderNumber: orders.orderNumber, total: orders.total });

      // Syarat `menunggu` di WHERE: dua klik bersamaan hanya satu yang menang.
      if (updated.length === 0) throw new AlreadyHandled();

      await tx.insert(tenantTransactions).values({
        tenantId: auth.tenantId,
        orderId: id,
        description: `Pesanan #${updated[0].orderNumber}`,
        type: "pemasukan",
        amount: updated[0].total,
        source: "pesanan",
        status: "tercatat",
      });
    });
  } catch (error) {
    if (error instanceof AlreadyHandled) {
      return bad("Pesanan sudah diproses. Muat ulang untuk melihat status terbarunya.", 409);
    }
    if (isUniqueViolation(error)) {
      return bad("Pesanan ini sudah tercatat sebagai pemasukan.", 409);
    }
    throw error;
  }

  return Response.json({ ok: true });
}
