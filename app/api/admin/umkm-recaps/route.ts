import { and, count, desc, eq, sql, type SQL } from "drizzle-orm";
import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { umkmRecaps } from "@/lib/db/schema";
import {
  parseNonNegativeAmount,
  validateUmkmRecapForm,
  type UmkmRecapFormValues,
} from "@/lib/umkm-recap";

interface RecapSummary {
  count: number;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
}

const EMPTY_SUMMARY: RecapSummary = { count: 0, totalIncome: 0, totalExpense: 0, netBalance: 0 };

/**
 * Rekap manual UMKM — tab UMKM di halaman /transactions. Pencarian nama dan
 * paginasi dihitung di SQL; ringkasan per hari (kartu tab + kartu dashboard)
 * datang dari GROUP BY supaya browser hanya menerima angka, bukan seluruh
 * tabel. Ringkasan sengaja mengabaikan `q` — sama dengan perilaku lamanya
 * (kartu menampilkan total hari terpilih, bukan hasil pencarian).
 */
export async function GET(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const params = new URL(request.url).searchParams;
  const day = params.get("day") ?? "all";
  if (day !== "all" && day !== "1" && day !== "2") return bad("Hari tidak valid.");
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(params.get("limit") ?? "", 10) || 10));
  const q = (params.get("q") ?? "").trim().toLowerCase();

  const conditions: SQL[] = [];
  if (day !== "all") conditions.push(eq(umkmRecaps.eventDay, Number(day)));
  if (q) {
    const pattern = `%${q}%`;
    conditions.push(sql`lower(${umkmRecaps.tenantName}) LIKE ${pattern}`);
  }
  const where = and(...conditions);

  const [summaryRows, totalRows, rows] = await Promise.all([
    db
      .select({
        eventDay: umkmRecaps.eventDay,
        count: count(),
        income: sql<number>`COALESCE(SUM(${umkmRecaps.income}), 0)`,
        expense: sql<number>`COALESCE(SUM(${umkmRecaps.expense}), 0)`,
      })
      .from(umkmRecaps)
      .groupBy(umkmRecaps.eventDay),
    db.select({ total: count() }).from(umkmRecaps).where(where),
    db
      .select()
      .from(umkmRecaps)
      .where(where)
      .orderBy(desc(umkmRecaps.createdAt), desc(umkmRecaps.id))
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const summaries: Record<string, RecapSummary> = {
    all: { ...EMPTY_SUMMARY },
    "1": { ...EMPTY_SUMMARY },
    "2": { ...EMPTY_SUMMARY },
  };
  const all = { ...EMPTY_SUMMARY };
  for (const row of summaryRows) {
    const income = Number(row.income);
    const expense = Number(row.expense);
    all.count += row.count;
    all.totalIncome += income;
    all.totalExpense += expense;
    if (row.eventDay === 1 || row.eventDay === 2) {
      summaries[String(row.eventDay)] = {
        count: row.count,
        totalIncome: income,
        totalExpense: expense,
        netBalance: income - expense,
      };
    }
  }
  all.netBalance = all.totalIncome - all.totalExpense;
  summaries.all = all;

  return Response.json({
    recaps: rows,
    total: totalRows[0]?.total ?? 0,
    summaries,
    page,
    limit,
  });
}

/** Input rekap baru dari modal admin. */
export async function POST(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");
  if (body.eventDay !== 1 && body.eventDay !== 2) return bad("Hari pelaksanaan tidak valid.");

  // Validasi yang sama dengan form di klien — diulang di server karena input
  // dari klien tidak boleh dipercaya.
  const values: UmkmRecapFormValues = {
    eventDay: body.eventDay,
    tenantName: textField(body, "tenantName"),
    incomeRaw: typeof body.income === "number" ? String(body.income) : "",
    expenseRaw: typeof body.expense === "number" ? String(body.expense) : "",
  };
  const errors = validateUmkmRecapForm(values);
  const firstError = Object.values(errors)[0];
  if (firstError) return bad(firstError);

  const rows = await db
    .insert(umkmRecaps)
    .values({
      eventDay: values.eventDay,
      tenantName: values.tenantName,
      income: parseNonNegativeAmount(values.incomeRaw)!,
      expense: parseNonNegativeAmount(values.expenseRaw, { allowEmpty: true })!,
      recordedBy: auth.user.username,
    })
    .returning();

  return Response.json(rows[0], { status: 201 });
}
