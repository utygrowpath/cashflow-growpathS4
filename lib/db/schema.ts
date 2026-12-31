import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Enum memakai string literal yang persis sama dengan yang dipakai frontend
 * (lib/cashflow.ts, lib/tenant-preview.ts, app/register/RegisterForm.tsx) supaya
 * response API bisa langsung dikonsumsi tanpa pemetaan.
 */
export const userRoleEnum = pgEnum("user_role", ["admin", "tenant"]);
export const tenantStatusEnum = pgEnum("tenant_status", ["aktif", "menunggu", "nonaktif"]);
export const tenantTypeEnum = pgEnum("tenant_type", ["kwu", "umum"]);
export const businessCategoryEnum = pgEnum("business_category", [
  "kuliner",
  "kerajinan",
  "industri-digital",
  "jasa",
  "bisnis-digital",
]);
export const clusterEnum = pgEnum("cluster", [
  "Kuliner",
  "Kerajinan",
  "Industri Digital",
  "Jasa",
  "Bisnis Digital",
]);
export const productCategoryEnum = pgEnum("product_category", [
  "Makanan & Minuman",
  "Camilan",
  "Kerajinan",
  "Pakaian & Aksesori",
  "Lainnya",
]);
export const orderStatusEnum = pgEnum("order_status", ["menunggu", "berhasil", "ditolak"]);
export const cashflowTypeEnum = pgEnum("cashflow_type", ["pemasukan", "pengeluaran"]);
export const cashflowStatusEnum = pgEnum("cashflow_status", ["tercatat", "dibatalkan"]);
export const txSourceEnum = pgEnum("tx_source", ["pesanan", "pengeluaran"]);

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    role: userRoleEnum("role").notNull(),
    username: text("username").notNull().unique(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    createdAt,
  },
  (t) => [index("idx_users_role").on(t.role)],
);

/**
 * Satu baris = satu tenant. Menyatukan tiga sumber yang sebelumnya terpisah:
 * akun register (name/businessName/category), daftar admin (booth/cluster/fee),
 * dan preview tenant (tenantName/booth).
 *
 * order_seq: penghitung nomor pesanan per-tenant, di-update atomik supaya
 * GP-001 tidak duplikat saat dua buyer memesan bersamaan.
 */
export const tenants = pgTable(
  "tenants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    userId: uuid("user_id").unique().references(() => users.id),
    orderSeq: integer("order_seq").notNull().default(0),
    name: text("name").notNull(),
    ownerName: text("owner_name").notNull(),
    username: text("username"),
    phone: text("phone"),
    email: text("email"),
    businessCategory: businessCategoryEnum("business_category"),
    cluster: clusterEnum("cluster"),
    tenantType: tenantTypeEnum("tenant_type"),
    npm: text("npm"),
    prodi: text("prodi"),
    tenantNumber: integer("tenant_number"),
    eventDay: integer("event_day"),
    boothCode: text("booth_code").unique(),
    slug: text("slug").notNull().unique(),
    feeAmount: bigint("fee_amount", { mode: "number" }).notNull().default(0),
    paid: boolean("paid").notNull().default(false),
    status: tenantStatusEnum("status").notNull().default("menunggu"),
    paymentMethod: text("payment_method").notNull().default("QRIS"),
    createdAt,
  },
  (t) => [
    index("idx_tenants_status").on(t.status),
    uniqueIndex("tenants_event_day_tenant_number_unique").on(
      t.eventDay,
      t.tenantNumber
    ),
    uniqueIndex("tenants_username_unique").on(t.username),
  ],
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    price: bigint("price", { mode: "number" }).notNull(),
    stock: integer("stock").notNull().default(0),
    category: productCategoryEnum("category").notNull().default("Lainnya"),
    active: boolean("active").notNull().default(true),
    createdAt,
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_products_tenant_active").on(t.tenantId, t.active)],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    orderNumber: text("order_number").notNull(),
    status: orderStatusEnum("status").notNull().default("menunggu"),
    total: bigint("total", { mode: "number" }).notNull().default(0),
    rejectionReason: text("rejection_reason"),
    validatedAt: timestamp("validated_at", { withTimezone: true }),
    createdAt,
  },
  (t) => [
    uniqueIndex("uq_orders_tenant_number").on(t.tenantId, t.orderNumber),
    index("idx_orders_tenant_status_created").on(t.tenantId, t.status, t.createdAt),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    unitPrice: bigint("unit_price", { mode: "number" }).notNull(),
    quantity: integer("quantity").notNull(),
  },
  (t) => [index("idx_order_items_order").on(t.orderId)],
);

/**
 * Transaksi keuangan milik tenant — satu-satunya sumber cashflow, dipakai
 * halaman /tenant/transaksi **dan** halaman admin /transactions (monitoring).
 * receipt_* menyimpan kunci B2, bukan URL — presigned URL kedaluwarsa.
 */
export const tenantTransactions = pgTable(
  "tenant_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    description: text("description").notNull(),
    type: cashflowTypeEnum("type").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    source: txSourceEnum("source").notNull(),
    status: cashflowStatusEnum("status").notNull().default("tercatat"),
    note: text("note"),
    receiptName: text("receipt_name"),
    receiptKey: text("receipt_key"),
    receiptMime: text("receipt_mime"),
    createdAt,
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    // Diisi saat admin membatalkan transaksi dari halaman /transactions.
    cancelReason: text("cancel_reason"),
  },
  (t) => [
    index("idx_tenant_tx_tenant_created").on(t.tenantId, t.createdAt),
    // Menjamin tepat satu baris pemasukan per pesanan — menggantikan pencocokan
    // tiga cara (orderId | incomeTransactionId | deskripsi) yang dipakai kode lama.
    uniqueIndex("uq_tenant_tx_income_per_order")
      .on(t.orderId)
      .where(sql`${t.type} = 'pemasukan'`),
  ],
);

/**
 * Rekap manual harian tenant UMKM — tab UMKM di halaman /transactions, diisi
 * admin dari catatan PJ lapangan. Bukan cashflow sistem (KWU): tidak terhubung
 * ke pesanan/transaksi tenant, hanya angka pemasukan/pengeluaran harian.
 */
export const umkmRecaps = pgTable(
  "umkm_recaps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventDay: integer("event_day").notNull(),
    tenantName: text("tenant_name").notNull(),
    income: bigint("income", { mode: "number" }).notNull().default(0),
    expense: bigint("expense", { mode: "number" }).notNull().default(0),
    // Username admin yang mencatat — diisi dari sesi, bukan dari body.
    recordedBy: text("recorded_by"),
    createdAt,
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_umkm_recaps_day_created").on(t.eventDay, t.createdAt)],
);

/** Tabel satu baris untuk pengaturan event. */
export const settings = pgTable("settings", {
  id: text("id").primaryKey().default("main"),
  eventName: text("event_name").notNull().default("UTY Growpath Expo 2026"),
  eventDateLabel: text("event_date_label").notNull().default("7–8 Januari 2027"),
  eventDayOneDate: text("event_day_one_date").notNull().default("2027-01-07"),
  eventDayTwoDate: text("event_day_two_date").notNull().default("2027-01-08"),
  timezoneLabel: text("timezone_label").notNull().default("WIB (UTC+7)"),
  previewHideData: boolean("preview_hide_data").notNull().default(false),
});

/**
 * Penghitung bernomor (TNT- dan nomor pesanan per tenant).
 * Di-update atomik dengan INSERT ... ON CONFLICT DO UPDATE supaya tidak ada
 * duplikat saat beberapa request masuk bersamaan.
 */
export const counters = pgTable("counters", {
  key: text("key").primaryKey(),
  value: integer("value").notNull().default(0),
});
