import { asc, desc, eq, sql } from "drizzle-orm";
import type { ProductSaleRecord, VisitorLog } from "@/app/(admin)/lib/admin-store";
import { requireRole } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import {
  toCashflowSummary,
  toSettings,
  toTenant,
  toTransaction,
  type CashflowSummaryRow,
} from "@/lib/db/mappers";
import { products, settings, tenantTransactions, tenants, users } from "@/lib/db/schema";
import { formatBusinessCategory } from "@/lib/tenant";

interface PesertaRow {
  id: number;
  name: string;
  gender?: string;
  status: string;
  createdAt: string;
}

interface ProductSaleRow {
  id: string;
  name: string;
  tenant_code: string;
  tenant_name: string;
  tenant_number: number | null;
  booth_code: string | null;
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
    SELECT p.id, p.name, t.code AS tenant_code, t.name AS tenant_name, t.tenant_number, t.booth_code, p.category,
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
    category: row.category,
    unitPrice: Number(row.unit_price),
    quantitySold: Number(row.quantity_sold),
    orderCount: Number(row.order_count),
    costAmount: 0,
    eventDate: row.event_date,
  }));
}

/**
 * Daftar peserta dibaca langsung dari aplikasi pendaftaran (bukan DB lokal).
 * Instansi ← status (mahasiswa/umum); Sesi tidak ada padanannya → "-";
 * semua baris dianggap check-in lewat aplikasi, jadi Metode = "QR Check-in".
 *
 * Panggilan ini yang paling mahal (timeout 5s ke domain lain), jadi hasilnya
 * dibagi lewat cache pendek + satu fetch saja yang boleh jalan bersamaan:
 * tanpa ini, tiap request bootstrap menambah antrean di bawah beban. Gagal =
 * pakai data terakhir (atau [] sekali), bukan daftar kosong mendadak tiap
 * request. shortcut: kalau daftar harus selalu live, turunkan VISITOR_TTL_MS
 * atau pindahkan ke push/webhook dari aplikasi pendaftaran.
 */
const VISITOR_TTL_MS = 15_000;
let visitorCache: { at: number; data: VisitorLog[] } | null = null;
let visitorInFlight: Promise<VisitorLog[]> | null = null;

async function fetchVisitors(): Promise<VisitorLog[]> {
  if (visitorCache && Date.now() - visitorCache.at < VISITOR_TTL_MS) {
    return visitorCache.data;
  }
  if (visitorInFlight) return visitorInFlight;

  visitorInFlight = (async () => {
    let next = visitorCache?.data ?? [];
    try {
      const base = process.env.UTYGROWPATH_APP_URL?.replace(/\/$/, "");
      if (base) {
        const res = await fetch(`${base}/api/peserta?limit=500`, {
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const body = (await res.json()) as { ok?: boolean; data?: PesertaRow[] };
          if (body.ok && Array.isArray(body.data)) {
            next = body.data.map((p) => ({
              id: String(p.id),
              name: p.name,
              gender: p.gender || "-",
              affiliation: p.status || "-",
              session: "-",
              checkedInAt: p.createdAt,
              method: "QR Check-in" as const,
            }));
          }
        }
      }
    } catch {
      // Aplikasi pendaftaran mati — pertahankan data terakhir.
    }
    visitorCache = { at: Date.now(), data: next };
    return next;
  })().finally(() => {
    visitorInFlight = null;
  });
  return visitorInFlight;
}

/**
 * Satu pintu untuk memuat data admin yang ukurannya terbatas: tenant,
 * pengunjung, rekap produk, pengaturan, ringkasan (agregat SQL) dan 5
 * transaksi terbaru untuk dashboard.
 *
 * Daftar transaksi lengkap TIDAK lagi dikirim di sini — jumlah barisnya tumbuh
 * tanpa batas dan akan memperlambat setiap halaman admin. Halaman Transaksi
 * menarik datanya sendiri lewat GET /api/admin/transactions (filter + paginasi),
 * dan Analytics/Dashboard memakai agregat dari /api/admin/analytics/overview.
 */
export async function GET() {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const [summaryRows, recentRows, tenantRows, productTenantRows, settingRows, visitors, productSales] =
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
      db
        .select({ tenant: tenants, username: users.username })
        .from(tenants)
        .leftJoin(users, eq(tenants.userId, users.id))
        .orderBy(asc(tenants.code)),
      db.selectDistinct({ tenantId: products.tenantId }).from(products),
      db.select().from(settings).limit(1),
      fetchVisitors(),
      fetchProductSales(),
    ]);

  const tenantsWithProducts = new Set(productTenantRows.map((row) => row.tenantId));
  const summary = toCashflowSummary(
    (summaryRows as unknown as CashflowSummaryRow[])[0],
  );

  return Response.json({
    summary,
    recentTransactions: recentRows.map((row) =>
      toTransaction(
        row.tx,
        row.tenantName ?? "-",
        row.tenantOwner ?? "-",
        row.tenantCluster ?? formatBusinessCategory(row.tenantBusinessCategory),
      ),
    ),
    tenants: tenantRows.map((row) =>
      toTenant(row.tenant, row.username, tenantsWithProducts.has(row.tenant.id)),
    ),
    visitors,
    productSales,
    settings: settingRows[0] ? toSettings(settingRows[0]) : undefined,
  });
}
