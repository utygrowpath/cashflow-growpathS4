import { and, eq } from "drizzle-orm";
import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { toTransaction } from "@/lib/db/mappers";
import { tenantTransactions, tenants } from "@/lib/db/schema";
import { formatBusinessCategory } from "@/lib/tenant";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");
  const reason = textField(body, "reason");
  if (reason.length < 5) {
    return bad("Tuliskan alasan pembatalan minimal 5 karakter untuk catatan audit.");
  }

  const { id } = await params;
  if (!UUID_PATTERN.test(id)) return bad("Transaksi tidak ditemukan.", 404);

  // Syarat `tercatat` di WHERE membuat pembatalan ganda gagal di DB,
  // bukan hanya dicek di klien.
  const rows = await db
    .update(tenantTransactions)
    .set({ status: "dibatalkan", cancelledAt: new Date(), cancelReason: reason })
    .where(and(eq(tenantTransactions.id, id), eq(tenantTransactions.status, "tercatat")))
    .returning();

  if (rows.length === 0) {
    return bad("Transaksi tidak ditemukan atau sudah dibatalkan.", 404);
  }
  const tenantRows = await db
    .select({
      name: tenants.name,
      ownerName: tenants.ownerName,
      cluster: tenants.cluster,
      businessCategory: tenants.businessCategory,
    })
    .from(tenants)
    .where(eq(tenants.id, rows[0].tenantId))
    .limit(1);
  return Response.json(
    toTransaction(
      rows[0],
      tenantRows[0]?.name ?? "-",
      tenantRows[0]?.ownerName ?? "-",
      tenantRows[0]?.cluster ?? formatBusinessCategory(tenantRows[0]?.businessCategory),
    ),
  );
}
