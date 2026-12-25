import { and, count, desc, eq, sql, type SQL } from "drizzle-orm";
import {
  fromWibDateTimeLocalValue,
  parseAmountInput,
  validateTransactionForm,
  type TransactionFormValues,
} from "@/lib/cashflow";
import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { toTransaction } from "@/lib/db/mappers";
import { tenantTransactions, tenants } from "@/lib/db/schema";
import { formatBusinessCategory, LABEL_TO_BUSINESS_CATEGORY } from "@/lib/tenant";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Daftar transaksi untuk halaman /transactions. Filter (tipe, kategori, rentang
 * tanggal WIB, pencarian tenant/catatan) dan paginasi dihitung di SQL supaya
 * tidak pernah menarik seluruh tabel ke browser — performanya tetap sama
 * berapa pun banyak transaksinya. Urutan identik dengan versi lamanya:
 * terbaru dulu (created_at DESC, id DESC).
 */
export async function GET(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const params = new URL(request.url).searchParams;

  const type = params.get("type") ?? "";
  if (type && type !== "pemasukan" && type !== "pengeluaran") {
    return bad("Jenis transaksi tidak valid.");
  }
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  if ((from && !DATE_RE.test(from)) || (to && !DATE_RE.test(to))) {
    return bad("Format tanggal tidak valid.");
  }
  if (from && to && from > to) {
    return bad("Tanggal selesai tidak boleh sebelum tanggal mulai.");
  }

  const page = Math.max(1, Number.parseInt(params.get("page") ?? "", 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(params.get("limit") ?? "", 10) || 50),
  );
  const category = (params.get("category") ?? "").trim();
  const tenantQuery = (params.get("q") ?? "").trim().toLowerCase();
  const noteQuery = (params.get("note") ?? "").trim().toLowerCase();

  const conditions: SQL[] = [];
  const dateConditions: SQL[] = [];
  if (type) conditions.push(sql`${tenantTransactions.type} = ${type}`);
  if (category) {
    // tx.category = cluster tenant, atau label business_category bila klaster
    // kosong — filter memakai padanan dua sisi agar cocok dengan klien.
    const businessKey = (LABEL_TO_BUSINESS_CATEGORY as Record<string, string>)[category];
    conditions.push(
      businessKey
        ? sql`(lower(${tenants.cluster}::text) = lower(${category}) OR (${tenants.cluster} IS NULL AND lower(${tenants.businessCategory}::text) = lower(${businessKey})))`
        : sql`lower(${tenants.cluster}::text) = lower(${category})`,
    );
  }
  // Penyaringan tanggal ikut hari WIB, sama dengan klien.
  if (from) {
    const condition = sql`(${tenantTransactions.createdAt} AT TIME ZONE 'Asia/Jakarta')::date >= ${from}::date`;
    conditions.push(condition);
    dateConditions.push(condition);
  }
  if (to) {
    const condition = sql`(${tenantTransactions.createdAt} AT TIME ZONE 'Asia/Jakarta')::date <= ${to}::date`;
    conditions.push(condition);
    dateConditions.push(condition);
  }
  if (tenantQuery) {
    const pattern = `%${tenantQuery}%`;
    conditions.push(
      sql`lower(${tenants.name} || ' ' || ${tenants.ownerName} || ' ' || ${tenantTransactions.description}) LIKE ${pattern}`,
    );
  }
  if (noteQuery) {
    const pattern = `%${noteQuery}%`;
    conditions.push(
      sql`lower(${tenantTransactions.description} || ' ' || COALESCE(${tenantTransactions.note}, '')) LIKE ${pattern}`,
    );
  }
  const where = and(...conditions);
  const dateWhere = and(...dateConditions);

  const [totalRows, rows, dateSummaryRows] = await Promise.all([
    db
      .select({ total: count() })
      .from(tenantTransactions)
      .leftJoin(tenants, eq(tenants.id, tenantTransactions.tenantId))
      .where(where),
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
      .where(where)
      .orderBy(desc(tenantTransactions.createdAt), desc(tenantTransactions.id))
      .limit(limit)
      .offset((page - 1) * limit),
    db
      .select({
        total: count(),
        income: sql<number>`COALESCE(SUM(${tenantTransactions.amount}) FILTER (WHERE ${tenantTransactions.status} = 'tercatat' AND ${tenantTransactions.type} = 'pemasukan'), 0)`,
        expense: sql<number>`COALESCE(SUM(${tenantTransactions.amount}) FILTER (WHERE ${tenantTransactions.status} = 'tercatat' AND ${tenantTransactions.type} = 'pengeluaran'), 0)`,
      })
      .from(tenantTransactions)
      .where(dateWhere),
  ]);

  const dateSummary = dateSummaryRows[0];

  return Response.json({
    rows: rows.map((row) =>
      toTransaction(
        row.tx,
        row.tenantName ?? "-",
        row.tenantOwner ?? "-",
        row.tenantCluster ?? formatBusinessCategory(row.tenantBusinessCategory),
      ),
    ),
    total: totalRows[0]?.total ?? 0,
    dateSummary: {
      total: Number(dateSummary?.total ?? 0),
      income: Number(dateSummary?.income ?? 0),
      expense: Number(dateSummary?.expense ?? 0),
    },
    page,
    limit,
  });
}

/**
 * Pencatatan manual transaksi tenant. Halaman admin tidak mengubah tampilan
 * maupun formulirnya, jadi pemilihan tenant datang dari pemanggil lewat
 * `tenantId` (kode tenant `TNT-xxx`, sama dengan `Tenant.id` di store admin) —
 * UI admin sendiri berperan sebagai monitor.
 */
export async function POST(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const type = textField(body, "type");
  if (type !== "pemasukan" && type !== "pengeluaran") {
    return bad("Jenis transaksi tidak valid.");
  }

  // Validasi yang sama dengan form di klien — diulang di server karena input
  // dari klien tidak boleh dipercaya.
  const values: TransactionFormValues = {
    type,
    amountRaw: textField(body, "amountRaw"),
    description: textField(body, "description"),
    category: textField(body, "category"),
    occurredAtLocal: textField(body, "occurredAtLocal"),
    officer: textField(body, "officer"),
    note: textField(body, "note"),
  };
  const errors = validateTransactionForm(values);
  const firstError = Object.values(errors)[0];
  if (firstError) return bad(firstError);

  const tenantId = textField(body, "tenantId");
  if (!tenantId) return bad("Sertakan tenantId (kode tenant) yang bersangkutan.");
  const tenantRows = await db
    .select({
      id: tenants.id,
      name: tenants.name,
      ownerName: tenants.ownerName,
      cluster: tenants.cluster,
      businessCategory: tenants.businessCategory,
    })
    .from(tenants)
    .where(eq(tenants.code, tenantId))
    .limit(1);
  if (!tenantRows[0]) return bad("Tenant tidak ditemukan.", 404);

  const amount = parseAmountInput(values.amountRaw)!;

  const rows = await db
    .insert(tenantTransactions)
    .values({
      tenantId: tenantRows[0].id,
      description: values.description,
      // Enum `source` hanya punya "pesanan" | "pengeluaran" — pencatatan manual
      // mengikuti jenis transaksinya karena tidak ada baris pesanan terkait.
      source: values.type === "pemasukan" ? "pesanan" : "pengeluaran",
      type: values.type,
      amount,
      note: values.note || null,
      createdAt: new Date(fromWibDateTimeLocalValue(values.occurredAtLocal)),
    })
    .returning();

  return Response.json(
    toTransaction(
      rows[0],
      tenantRows[0].name,
      tenantRows[0].ownerName,
      tenantRows[0].cluster ?? formatBusinessCategory(tenantRows[0].businessCategory),
    ),
    { status: 201 },
  );
}
