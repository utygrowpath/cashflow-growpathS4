import { and, eq, ne } from "drizzle-orm";
import { hashPassword } from "@/lib/auth/password";
import { db, type Tx } from "./client";
import { slugify } from "./ids";
import {
  counters,
  orderItems,
  orders,
  products,
  settings,
  tenantTransactions,
  tenants,
  users,
} from "./schema";

const TENANTS = [
  { code: "TNT-001", booth: "B-04", name: "Kopi Nalar Yogyakarta", cluster: "Kuliner", pic: "Arif Budiman", contact: "0812-3400-1104", fee: 500000, paid: true, status: "aktif" },
  { code: "TNT-002", booth: "B-05", name: "Dapur Sekar", cluster: "Kuliner", pic: "Siti Rahma", contact: "0813-2200-1105", fee: 500000, paid: true, status: "aktif" },
  { code: "TNT-003", booth: "B-06", name: "Nusa Craft Studio", cluster: "Kriya & Kreatif", pic: "Rendra Mahendra", contact: "0857-8800-1106", fee: 500000, paid: true, status: "aktif" },
  { code: "TNT-004", booth: "A-02", name: "UTY Career & Tech Hub", cluster: "Teknologi & Karier", pic: "Dina Kartika", contact: "0821-7700-1102", fee: 0, paid: true, status: "aktif" },
  { code: "TNT-005", booth: "C-01", name: "Sari Herbal Nusantara", cluster: "UMKM Binaan", pic: "Hendra Wijaya", contact: "0819-5500-1109", fee: 350000, paid: false, status: "menunggu" },
] as const;

const DEMO_PRODUCTS = [
  { name: "Nasi Padi", description: "Nasi putih dengan lauk andalan kedai.", price: 18000, stock: 20, category: "Makanan & Minuman" },
  { name: "Es Teh Padi", description: "Es teh manis segar.", price: 7000, stock: 30, category: "Makanan & Minuman" },
  { name: "Pisang Goreng", description: "Pisang goreng renyah.", price: 12000, stock: 0, category: "Camilan", active: false },
] as const;

/** Pesanan contoh milik TNT-001 — dua sudah diterima (pemasukan tercatat), satu menunggu. */
const DEMO_ORDERS = [
  { orderNumber: "GP-001", status: "berhasil", createdAt: "2026-12-07T05:05:00.000Z", validatedAt: "2026-12-07T05:08:00.000Z", items: [["Nasi Padi", 2], ["Es Teh Padi", 3]] },
  { orderNumber: "GP-002", status: "berhasil", createdAt: "2026-12-07T05:25:00.000Z", validatedAt: "2026-12-07T05:27:00.000Z", items: [["Nasi Padi", 1], ["Es Teh Padi", 2]] },
  { orderNumber: "GP-003", status: "menunggu", createdAt: "2026-12-07T05:40:00.000Z", validatedAt: null, items: [["Es Teh Padi", 2]] },
] as const;

/**
 * Data contoh (tenant, produk, transaksi, penghitung nomor).
 * Dipakai dua tempat: `npm run db:seed` dan tombol "Atur Ulang" di Settings.
 */
export async function insertDemoData(tx: Tx, tenantUserId: string | null): Promise<void> {
  const tenantRows = await tx
    .insert(tenants)
    .values(
      TENANTS.map((t, index) => ({
        code: t.code,
        name: t.name,
        ownerName: t.pic,
        phone: t.contact,
        cluster: t.cluster,
        boothCode: t.booth,
        slug: slugify(t.name),
        feeAmount: t.fee,
        paid: t.paid,
        status: t.status,
        // Tenant pertama terhubung ke akun tenant demo supaya alur pesanan bisa diuji.
        userId: index === 0 ? tenantUserId : null,
        createdAt: new Date(t.code === "TNT-001" ? "2026-12-07T01:15:00.000Z" : "2026-12-07T02:00:00.000Z"),
      })),
    )
    .returning({ id: tenants.id, code: tenants.code });

  const kopiNalar = tenantRows.find((row) => row.code === "TNT-001")!;

  const productRows = await tx
    .insert(products)
    .values(
      DEMO_PRODUCTS.map((p) => ({
        tenantId: kopiNalar.id,
        name: p.name,
        description: p.description,
        price: p.price,
        stock: p.stock,
        category: p.category,
        active: "active" in p ? p.active : true,
      })),
    )
    .returning({ id: products.id, name: products.name, price: products.price });

  const productByName = new Map(productRows.map((row) => [row.name, row]));

  for (const demo of DEMO_ORDERS) {
    const items = demo.items.map(([name, quantity]) => {
      const product = productByName.get(name)!;
      return { productId: product.id, name, quantity, unitPrice: product.price };
    });
    const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

    const orderRows = await tx
      .insert(orders)
      .values({
        tenantId: kopiNalar.id,
        orderNumber: demo.orderNumber,
        status: demo.status,
        total,
        createdAt: new Date(demo.createdAt),
        validatedAt: demo.validatedAt ? new Date(demo.validatedAt) : null,
      })
      .returning({ id: orders.id, orderNumber: orders.orderNumber, total: orders.total });

    const order = orderRows[0];
    await tx.insert(orderItems).values(items.map((item) => ({ orderId: order.id, ...item })));

    if (demo.status === "berhasil") {
      await tx.insert(tenantTransactions).values({
        tenantId: kopiNalar.id,
        orderId: order.id,
        description: `Pesanan #${order.orderNumber}`,
        type: "pemasukan",
        amount: order.total,
        source: "pesanan",
        status: "tercatat",
        createdAt: new Date(demo.validatedAt!),
      });
    }
  }

  await tx.insert(tenantTransactions).values({
    tenantId: kopiNalar.id,
    description: "Beli es batu dan gelas plastik",
    type: "pengeluaran",
    amount: 15000,
    source: "pengeluaran",
    status: "tercatat",
    note: "Nota warung sebelah booth B-04.",
    createdAt: new Date("2026-12-07T05:50:00.000Z"),
  });

  // Nomor pesanan lanjut dari data contoh (GP-004 dst).
  await tx.update(tenants).set({ orderSeq: DEMO_ORDERS.length }).where(eq(tenants.id, kopiNalar.id));

  // Lanjutkan nomor setelah data contoh, bukan mulai dari 1 lagi.
  await tx
    .insert(counters)
    .values([{ key: "TNT", value: TENANTS.length }])
    .onConflictDoNothing();
}

/** Jalankan sekali lewat `npm run db:seed`; aman diulang. */
export async function seedIfEmpty(): Promise<void> {
  const adminUsername = (process.env.ADMIN_USERNAME ?? "admin").toLowerCase();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, adminUsername))
    .limit(1);
  if (existing.length > 0) {
    console.log("Sudah pernah di-seed (akun admin ada). Tidak diubah.");
    return;
  }

  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) throw new Error("ADMIN_PASSWORD belum di-set di .env.local");
  const tenantPassword = process.env.TENANT_PASSWORD ?? adminPassword;

  await db.transaction(async (tx) => {
    await tx
      .insert(settings)
      .values({ id: "main" })
      .onConflictDoUpdate({ target: settings.id, set: { id: "main" } });

    const userRows = await tx
      .insert(users)
      .values([
        { role: "admin", username: adminUsername, email: "admin@growpath.test", passwordHash: await hashPassword(adminPassword) },
        { role: "tenant", username: "tenant", email: "tenant@growpath.test", passwordHash: await hashPassword(tenantPassword) },
      ])
      .returning({ id: users.id, username: users.username });

    await insertDemoData(tx, userRows.find((row) => row.username === "tenant")!.id);
  });

  console.log(`Seed selesai. Admin: ${adminUsername} / (lihat ADMIN_PASSWORD di .env.local)`);
  console.log("Tenant demo: tenant / (lihat TENANT_PASSWORD atau ADMIN_PASSWORD)");
}

/**
 * Kembalikan tenant/produk/transaksi ke data contoh.
 * shortcut: akun tenant yang pernah mendaftar ikut terhapus supaya username-nya
 * bisa dipakai lagi — kalau suatu saat akun harus dipertahankan, pisahkan
 * penghapusan users dari reset ini. Akun demo "tenant" dipertahankan karena
 * tidak dibuat ulang oleh seed.
 */
export async function resetDemoData(): Promise<void> {
  const tenantUser = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, "tenant"))
    .limit(1);

  await db.transaction(async (tx) => {
    await tx.delete(tenants); // ikut menghapus products, orders, tenant_transactions
    await tx
      .delete(users)
      .where(and(eq(users.role, "tenant"), ne(users.username, "tenant")));
    await tx.delete(counters);
    await insertDemoData(tx, tenantUser[0]?.id ?? null);
  });
}
