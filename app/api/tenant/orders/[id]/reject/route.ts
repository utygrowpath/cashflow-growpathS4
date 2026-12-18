import { and, eq } from "drizzle-orm";
import { requireTenant } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { orders } from "@/lib/db/schema";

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
  const rows = await db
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

  if (rows.length === 0) {
    return bad("Pesanan sudah diproses. Muat ulang untuk melihat status terbarunya.", 409);
  }
  return Response.json({ ok: true });
}
