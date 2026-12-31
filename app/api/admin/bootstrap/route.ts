import { desc, eq, sql } from "drizzle-orm";
import type { ProductSaleRecord } from "@/app/(admin)/lib/admin-store";
import { requireRole } from "@/lib/auth/guard";
import { wibDateKey } from "@/lib/cashflow";
import { db } from "@/lib/db/client";
import {
  toCashflowSummary,
  toSettings,
  toTransaction,
  type CashflowSummaryRow,
} from "@/lib/db/mappers";
import { settings, tenantTransactions, tenants } from "@/lib/db/schema";
import { formatBusinessCategory } from "@/lib/tenant";
import { fetchVisitors } from "@/lib/visitors";

interface ProductSaleRow {
  id: string;
  name: string;
  tenant_code: string;
  tenant_name: string;
  tenant_number: number | null;
  booth_code: string | null;
  tenant_cluster: string | null;
  category: string;
  unit_price: string | number;
  quantity_sold: number;
  order_count: number;
  event_date: string;
}

/**
 * Rekap penjualan per produk dari pesanan yang sudah diterima — sumber angka
 * "Produk Terlaris" & "Tenant Teratas" di dashboard. Tidak ada data biaya di
 * DB, jadi `costAmount` 0 (net revenue = gross).
 */
async function fetchProductSales(): Promise<ProductSaleRecord[]> {
  const rows = (await db.execute(sql`
    SELECT p.id, p.name, t.code AS tenant_code, t.name AS tenant_name, t.tenant_number, t.booth_code,
           t.cluster::text AS tenant_cluster, p.category,
           p.price AS unit_price,
           CAST(SUM(oi.quantity) AS integer) AS quantity_sold,
           CAST(COUNT(DISTINCT o.id) AS integer) AS order_count,
           to_char((o.created_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS event_date
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id AND o.status = 'berhasil'
    JOIN products p ON p.id = oi.product_id
    JOIN tenants t ON t.id = p.tenant_id
    WHERE (o.created_at AT TIME ZONE 'Asia/Jakarta')::date IN (
      COALESCE((SELECT event_day_one_date FROM settings WHERE id = 'main'), '2027-01-07')::date,
      COALESCE((SELECT event_day_two_date FROM settings WHERE id = 'main'), '2027-01-08')::date
    )
    GROUP BY p.id, t.id, (o.created_at AT TIME ZONE 'Asia/Jakarta')::date
  `)) as unknown as ProductSaleRow[];

  return rows.map((row) => ({
    id: row.id,
    productName: row.name,
    tenantId: row.tenant_code,
    tenantName: row.tenant_name,
    tenantNumber: row.tenant_number,
    boothCode: row.booth_code ?? "",
    // Klaster tenant (bukan kategori produk) — dipakai kolom "Kategori" di
    // daftar Top Tenant dashboard.
    tenantCluster: row.tenant_cluster,
    category: row.category,
    unitPrice: Number(row.unit_price),
    quantitySold: Number(row.quantity_sold),
    orderCount: Number(row.order_count),
    costAmount: 0,
    eventDate: row.event_date,
  }));
}

/**
 * Satu pintu untuk memuat data admin yang ukurannya terbatas & sudah
 * berupa angka: ringkasan cashflow (agregat SQL), metrik dashboard (jumlah
 * tenant & pengunjung — bukan daftarnya), 5 transaksi terbaru, rekap
 * penjualan, dan pengaturan.
 *
 * Daftar transaksi, tenant, dan pengunjung TIDAK lagi dikirim di sini —
 * masing-masing punya endpoint sendiri yang dipanggil saat halamannya dibuka:
 * GET /api/admin/transactions, GET /api/admin/tenants, GET /api/admin/visitors.
 * Dashboard hanya menerima angka supaya payload tetap kecil dan cepat.
 */
export async function GET() {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const [summaryRows, recentRows, tenantCountRows, settingRows, visitors, productSales] =
    await Promise.all([
      // Ringkasan dihitung di SQL — satu baris hasil, berapa pun panjang tabel.
      db.execute(sql`
        SELECT
          CAST(COALESCE(SUM(tt.amount) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pemasukan'), 0) AS bigint) AS income,
          CAST(COALESCE(SUM(tt.amount) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pengeluaran'), 0) AS bigint) AS expense,
          CAST(COUNT(*) FILTER (WHERE tt.status = 'tercatat') AS integer) AS recorded,
          CAST(COUNT(*) FILTER (WHERE tt.status = 'dibatalkan') AS integer) AS cancelled,
          CAST(COUNT(*) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pemasukan') AS integer) AS income_count,
          CAST(COUNT(*) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pengeluaran') AS integer) AS expense_count
        FROM tenant_transactions tt
      `),
      // Hanya kolom yang dipakai toTransaction + LIMIT 5 (Transaksi Terakhir).
      Promise.all([1, 2].map((day) =>
        db
          .select({
            tx: {
              id: tenantTransactions.id,
              createdAt: tenantTransactions.createdAt,
              description: tenantTransactions.description,
              type: tenantTransactions.type,
              amount: tenantTransactions.amount,
              status: tenantTransactions.status,
              note: tenantTransactions.note,
              cancelledAt: tenantTransactions.cancelledAt,
              cancelReason: tenantTransactions.cancelReason,
            },
            tenantName: tenants.name,
            tenantOwner: tenants.ownerName,
            tenantCluster: tenants.cluster,
            tenantBusinessCategory: tenants.businessCategory,
          })
          .from(tenantTransactions)
          .leftJoin(tenants, eq(tenants.id, tenantTransactions.tenantId))
          .where(sql`((${tenantTransactions.createdAt} AT TIME ZONE 'Asia/Jakarta')::date) = COALESCE((SELECT ${day === 1 ? sql.identifier("event_day_one_date") : sql.identifier("event_day_two_date")} FROM settings WHERE id = 'main'), ${day === 1 ? "2027-01-07" : "2027-01-08"})::date`)
          .orderBy(desc(tenantTransactions.createdAt), desc(tenantTransactions.id))
          .limit(5),
      )).then((rowsByDay) => rowsByDay.flat()),
      // Jumlah tenant (aktif & total, global maupun per hari acara) sebagai
      // angka — daftar tenant sendiri diambil halaman Tenants lewat GET /api/admin/tenants.
      db
        .select({
          total: sql<number>`CAST(COUNT(*) AS integer)`,
          active: sql<number>`CAST(COUNT(*) FILTER (WHERE ${tenants.status} = 'aktif') AS integer)`,
          day1Total: sql<number>`CAST(COUNT(*) FILTER (WHERE ${tenants.eventDay} = 1) AS integer)`,
          day1Active: sql<number>`CAST(COUNT(*) FILTER (WHERE ${tenants.eventDay} = 1 AND ${tenants.status} = 'aktif') AS integer)`,
          day2Total: sql<number>`CAST(COUNT(*) FILTER (WHERE ${tenants.eventDay} = 2) AS integer)`,
          day2Active: sql<number>`CAST(COUNT(*) FILTER (WHERE ${tenants.eventDay} = 2 AND ${tenants.status} = 'aktif') AS integer)`,
        })
        .from(tenants),
      db.select().from(settings).limit(1),
      fetchVisitors(),
      fetchProductSales(),
    ]);

  const summary = toCashflowSummary(
    (summaryRows as unknown as CashflowSummaryRow[])[0],
  );
  const settingsRow = settingRows[0] ? toSettings(settingRows[0]) : undefined;

  // Jumlah pengunjung per hari acara (kartu "Total Pengunjung" di dashboard
  // mengikuti filter hari). "Semua Hari" = pengunjung yang check-in pada
  // salah satu hari acara — sama dengan perilaku lamanya.
  const eventDates = new Set([
    settingsRow?.eventDayOneDate ?? "2027-01-07",
    settingsRow?.eventDayTwoDate ?? "2027-01-08",
  ]);
  const visitorCounts: Record<string, number> = {};
  let totalVisitorCount = 0;
  for (const visitor of visitors) {
    const date = wibDateKey(visitor.checkedInAt);
    if (!eventDates.has(date)) continue;
    visitorCounts[date] = (visitorCounts[date] ?? 0) + 1;
    totalVisitorCount += 1;
  }

  return Response.json({
    summary,
    metrics: {
      totalTenantCount: Number(tenantCountRows[0]?.total ?? 0),
      activeTenantCount: Number(tenantCountRows[0]?.active ?? 0),
      tenantCountsByDay: {
        "1": {
          total: Number(tenantCountRows[0]?.day1Total ?? 0),
          active: Number(tenantCountRows[0]?.day1Active ?? 0),
        },
        "2": {
          total: Number(tenantCountRows[0]?.day2Total ?? 0),
          active: Number(tenantCountRows[0]?.day2Active ?? 0),
        },
      },
      totalVisitorCount,
      visitorCounts,
    },
    recentTransactions: recentRows.map((row) =>
      toTransaction(
        row.tx,
        row.tenantName ?? "-",
        row.tenantOwner ?? "-",
        row.tenantCluster ?? formatBusinessCategory(row.tenantBusinessCategory),
      ),
    ),
    productSales,
    settings: settingsRow,
  });
}
