import { and, eq, gte, sql } from "drizzle-orm";
import { bad, readJson } from "@/lib/api";
import { db } from "@/lib/db/client";
import { isUniqueViolation } from "@/lib/db/errors";
import { orderItems, orders, products, tenants } from "@/lib/db/schema";

/** Stok tidak cukup — dipakai untuk keluar dari transaksi tanpa rollback manual. */
class StockInsufficient extends Error {}

interface WantedItem {
  productId: string;
  quantity: number;
}

/**
 * Pesanan dari pembeli (scan QR → menu publik). Tiga hal yang tidak boleh
 * dipercaya dari klien: harga (dihitung dari DB), stok (dikurangi atomik),
 * dan nomor pesanan (dari penghitung per tenant).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const rawItems = Array.isArray(body.items) ? body.items : null;
  if (!rawItems || rawItems.length === 0 || rawItems.length > 50) {
    return bad("Keranjang pesanan tidak valid.");
  }

  const wanted: WantedItem[] = [];
  for (const raw of rawItems) {
    if (typeof raw !== "object" || raw === null) return bad("Keranjang pesanan tidak valid.");
    const productId = typeof raw.productId === "string" ? raw.productId.trim() : "";
    const quantity = raw.quantity;
    if (!productId || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
      return bad("Jumlah pesanan tidak valid.");
    }
    wanted.push({ productId, quantity });
  }
  // Urutkan supaya dua pesanan bersamaan mengunci baris dengan urutan sama —
  // tanpa ini, saling potong bisa berakhir deadlock.
  wanted.sort((a, b) => a.productId.localeCompare(b.productId));

  const tenantRows = await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
  const tenant = tenantRows[0];
  if (!tenant) return bad("Menu tenant tidak ditemukan.", 404);
  if (tenant.status !== "aktif") {
    return bad("Tenant ini belum dapat menerima pesanan.", 404);
  }

  // Nomor pesanan diambil sebelum transaksi: baris `tenants` hanya terkunci
  // sesaat, bukan sampai insert selesai — pesanan untuk produk lain di tenant
  // yang sama tidak ikut mengantri di belakangnya. shortcut: kalau transaksi
  // dibatalkan, nomor itu hangus (gap), nomor tidak harus rapat.
  const seqRows = await db
    .update(tenants)
    .set({ orderSeq: sql`${tenants.orderSeq} + 1` })
    .where(eq(tenants.id, tenant.id))
    .returning({ orderSeq: tenants.orderSeq });
  const orderNumber = `GP-${String(seqRows[0].orderSeq).padStart(3, "0")}`;

  try {
    const created = await db.transaction(async (tx) => {
      let total = 0;
      const bought: { productId: string; name: string; unitPrice: number; quantity: number }[] = [];

      for (const item of wanted) {
        // `stock >= jumlah` di WHERE membuat pengurangan tidak pernah minus,
        // dan satu UPDATE = kunci baris sampai transaksi selesai.
        const rows = await tx
          .update(products)
          .set({ stock: sql`${products.stock} - ${item.quantity}` })
          .where(
            and(
              eq(products.id, item.productId),
              eq(products.tenantId, tenant.id),
              eq(products.active, true),
              gte(products.stock, item.quantity),
            ),
          )
          .returning({ name: products.name, price: products.price });

        if (rows.length === 0) {
          const current = await tx
            .select({ name: products.name })
            .from(products)
            .where(eq(products.id, item.productId))
            .limit(1);
          throw new StockInsufficient(current[0]?.name ?? "");
        }

        total += rows[0].price * item.quantity;
        bought.push({
          productId: item.productId,
          name: rows[0].name,
          unitPrice: rows[0].price,
          quantity: item.quantity,
        });
      }

      const orderRows = await tx
        .insert(orders)
        .values({ tenantId: tenant.id, orderNumber, total })
        .returning({ id: orders.id });

      await tx
        .insert(orderItems)
        .values(bought.map((item) => ({ orderId: orderRows[0].id, ...item })));

      return { id: orderRows[0].id, orderNumber, total };
    });

    return Response.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof StockInsufficient) {
      const name = error.message ? `“${error.message}”` : "Salah satu menu";
      return bad(`${name} tidak punya stok cukup. Periksa kembali keranjang Anda.`, 409);
    }
    if (isUniqueViolation(error)) return bad("Pesanan sama sedang diproses. Coba lagi.", 409);
    throw error;
  }
}
