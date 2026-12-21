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

interface SeedTenant {
  code: string;
  tenantNumber: number;
  booth: string;
  name: string;
  cluster: "Kuliner" | "Kerajinan" | "Industri Digital" | "Jasa" | "Bisnis Digital";
  businessCategory: "kuliner" | "kerajinan" | "industri-digital" | "jasa" | "bisnis-digital";
  tenantType: "kwu" | "umum";
  npm?: string;
  prodi?: string;
  pic: string;
  email: string;
  username?: string;
  contact: string;
  fee: number;
  paid: boolean;
  status: "aktif" | "menunggu" | "nonaktif";
  createdAt: string;
}

const TENANTS: SeedTenant[] = [
  {
    code: "TNT-001",
    tenantNumber: 1,
    booth: "B-01",
    name: "Kopi Nalar Yogyakarta",
    cluster: "Kuliner",
    businessCategory: "kuliner",
    tenantType: "kwu",
    npm: "5220411001",
    prodi: "Manajemen",
    pic: "Arif Budiman",
    email: "tenant@growpath.test",
    username: "tenant",
    contact: "081234001104",
    fee: 500000,
    paid: true,
    status: "aktif",
    createdAt: "2026-12-17T02:00:00.000Z",
  },
  {
    code: "TNT-002",
    tenantNumber: 2,
    booth: "B-02",
    name: "Nusa Craft Studio",
    cluster: "Kerajinan",
    businessCategory: "kerajinan",
    tenantType: "kwu",
    npm: "5220411002",
    prodi: "Desain Komunikasi Visual",
    pic: "Rendra Mahendra",
    email: "nusacraft@growpath.test",
    contact: "085788001106",
    fee: 500000,
    paid: true,
    status: "aktif",
    createdAt: "2026-12-17T02:15:00.000Z",
  },
  {
    code: "TNT-003",
    tenantNumber: 3,
    booth: "A-01",
    name: "Kreasi Pixel Studio",
    cluster: "Industri Digital",
    businessCategory: "industri-digital",
    tenantType: "umum",
    pic: "Nadia Kusuma",
    email: "kreasipixel@growpath.test",
    contact: "081322001105",
    fee: 500000,
    paid: true,
    status: "aktif",
    createdAt: "2026-12-17T02:30:00.000Z",
  },
  {
    code: "TNT-004",
    tenantNumber: 4,
    booth: "A-02",
    name: "UTY Career & Service Hub",
    cluster: "Jasa",
    businessCategory: "jasa",
    tenantType: "kwu",
    npm: "5220411004",
    prodi: "Sistem Informasi",
    pic: "Dina Kartika",
    email: "servicehub@growpath.test",
    contact: "082177001102",
    fee: 350000,
    paid: true,
    status: "aktif",
    createdAt: "2026-12-17T02:45:00.000Z",
  },
  {
    code: "TNT-005",
    tenantNumber: 5,
    booth: "C-01",
    name: "GrowDigital Commerce",
    cluster: "Bisnis Digital",
    businessCategory: "bisnis-digital",
    tenantType: "umum",
    pic: "Hendra Wijaya",
    email: "growdigital@growpath.test",
    contact: "081955001109",
    fee: 350000,
    paid: false,
    status: "menunggu",
    createdAt: "2026-12-17T03:00:00.000Z",
  },
];

const DEMO_PRODUCTS = [
  { tenantCode: "TNT-001", name: "Kopi Susu Nalar", description: "Espresso house blend dengan gula aren organik.", price: 18000, stock: 25, category: "Makanan & Minuman" },
  { tenantCode: "TNT-001", name: "Es Teh Leci", description: "Teh dingin dengan buah leci segar.", price: 12000, stock: 30, category: "Makanan & Minuman" },
  { tenantCode: "TNT-001", name: "Pisang Goreng Wijen", description: "Pisang goreng renyah topping wijen panggang.", price: 15000, stock: 0, category: "Camilan", active: false },
  { tenantCode: "TNT-002", name: "Tote Bag Batik Kanvas", description: "Tote bag kanvas tebal motif batik modern.", price: 65000, stock: 12, category: "Kerajinan" },
  { tenantCode: "TNT-002", name: "Gantungan Kunci Kulit", description: "Aksesori kulit sintetis grafir UTY Growpath.", price: 25000, stock: 20, category: "Kerajinan" },
  { tenantCode: "TNT-003", name: "Paket Template Konten", description: "Bundel template desain media sosial untuk UMKM.", price: 50000, stock: 15, category: "Lainnya" },
  { tenantCode: "TNT-004", name: "Review CV & Portofolio", description: "Sesi konsultasi karier dan review CV 20 menit.", price: 35000, stock: 10, category: "Lainnya" },
] as const;

const DEMO_ORDERS = [
  {
    tenantCode: "TNT-001",
    orderNumber: "GP-001",
    status: "berhasil",
    createdAt: "2026-12-18T02:15:00.000Z",
    validatedAt: "2026-12-18T02:20:00.000Z",
    items: [["Kopi Susu Nalar", 3], ["Es Teh Leci", 2]],
  },
  {
    tenantCode: "TNT-001",
    orderNumber: "GP-002",
    status: "berhasil",
    createdAt: "2026-12-18T04:10:00.000Z",
    validatedAt: "2026-12-18T04:15:00.000Z",
    items: [["Kopi Susu Nalar", 2], ["Es Teh Leci", 3]],
  },
  {
    tenantCode: "TNT-001",
    orderNumber: "GP-003",
    status: "menunggu",
    createdAt: "2026-12-18T05:40:00.000Z",
    validatedAt: null,
    items: [["Es Teh Leci", 2]],
  },
  {
    tenantCode: "TNT-002",
    orderNumber: "GP-001",
    status: "berhasil",
    createdAt: "2026-12-18T03:05:00.000Z",
    validatedAt: "2026-12-18T03:12:00.000Z",
    items: [["Tote Bag Batik Kanvas", 2], ["Gantungan Kunci Kulit", 3]],
  },
  {
    tenantCode: "TNT-003",
    orderNumber: "GP-001",
    status: "berhasil",
    createdAt: "2026-12-18T06:00:00.000Z",
    validatedAt: "2026-12-18T06:05:00.000Z",
    items: [["Paket Template Konten", 3]],
  },
  {
    tenantCode: "TNT-004",
    orderNumber: "GP-001",
    status: "berhasil",
    createdAt: "2026-12-18T07:10:00.000Z",
    validatedAt: "2026-12-18T07:18:00.000Z",
    items: [["Review CV & Portofolio", 2]],
  },
] as const;

const DEMO_EXPENSES = [
  {
    tenantCode: "TNT-001",
    description: "Beli es batu dan gelas plastik",
    amount: 25000,
    note: "Nota warung sebelah booth B-01.",
    createdAt: "2026-12-18T03:30:00.000Z",
  },
  {
    tenantCode: "TNT-002",
    description: "Beli plastik kemasan dan pita",
    amount: 30000,
    note: "Nota toko kemasan.",
    createdAt: "2026-12-18T04:45:00.000Z",
  },
] as const;

/**
 * Data contoh (tenant, produk, pesanan, transaksi, penghitung nomor).
 * Dipakai dua tempat: `npm run db:seed` dan tombol "Atur Ulang".
 */
export async function insertDemoData(tx: Tx, tenantUserId: string | null): Promise<void> {
  const tenantRows = await tx
    .insert(tenants)
    .values(
      TENANTS.map((t, index) => ({
        code: t.code,
        tenantNumber: t.tenantNumber,
        name: t.name,
        ownerName: t.pic,
        username: t.username ?? null,
        phone: t.contact,
        email: t.email,
        cluster: t.cluster,
        businessCategory: t.businessCategory,
        tenantType: t.tenantType,
        npm: t.npm ?? null,
        prodi: t.prodi ?? null,
        boothCode: t.booth,
        slug: slugify(t.name),
        feeAmount: t.fee,
        paid: t.paid,
        status: t.status,
        // Tenant pertama terhubung ke akun tenant demo supaya alur pesanan bisa diuji.
        userId: index === 0 ? tenantUserId : null,
        createdAt: new Date(t.createdAt),
      })),
    )
    .returning({ id: tenants.id, code: tenants.code });

  const tenantByCode = new Map(tenantRows.map((row) => [row.code, row]));

  const productRows = await tx
    .insert(products)
    .values(
      DEMO_PRODUCTS.map((p) => ({
        tenantId: tenantByCode.get(p.tenantCode)!.id,
        name: p.name,
        description: p.description,
        price: p.price,
        stock: p.stock,
        category: p.category,
        active: "active" in p ? p.active : true,
      })),
    )
    .returning({
      id: products.id,
      tenantId: products.tenantId,
      name: products.name,
      price: products.price,
    });

  const productByKey = new Map(
    productRows.map((row) => [`${row.tenantId}:${row.name}`, row]),
  );

  const orderCountByTenant = new Map<string, number>();

  for (const demo of DEMO_ORDERS) {
    const tenant = tenantByCode.get(demo.tenantCode)!;
    orderCountByTenant.set(tenant.id, (orderCountByTenant.get(tenant.id) ?? 0) + 1);

    const items = demo.items.map(([name, quantity]) => {
      const product = productByKey.get(`${tenant.id}:${name}`)!;
      return { productId: product.id, name, quantity, unitPrice: product.price };
    });
    const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

    const [order] = await tx
      .insert(orders)
      .values({
        tenantId: tenant.id,
        orderNumber: demo.orderNumber,
        status: demo.status,
        total,
        createdAt: new Date(demo.createdAt),
        validatedAt: demo.validatedAt ? new Date(demo.validatedAt) : null,
      })
      .returning({ id: orders.id, orderNumber: orders.orderNumber, total: orders.total });

    await tx.insert(orderItems).values(items.map((item) => ({ orderId: order.id, ...item })));

    if (demo.status === "berhasil") {
      await tx.insert(tenantTransactions).values({
        tenantId: tenant.id,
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

  for (const expense of DEMO_EXPENSES) {
    const tenant = tenantByCode.get(expense.tenantCode)!;
    await tx.insert(tenantTransactions).values({
      tenantId: tenant.id,
      description: expense.description,
      type: "pengeluaran",
      amount: expense.amount,
      source: "pengeluaran",
      status: "tercatat",
      note: expense.note,
      createdAt: new Date(expense.createdAt),
    });
  }

  // Lanjutkan nomor pesanan per tenant setelah data contoh.
  for (const [tenantId, seq] of orderCountByTenant.entries()) {
    await tx.update(tenants).set({ orderSeq: seq }).where(eq(tenants.id, tenantId));
  }

  // Lanjutkan nomor kode tenant setelah data contoh (TNT-006 dst).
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
 * Akun demo "tenant" dipertahankan karena tidak dibuat ulang oleh seed.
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
