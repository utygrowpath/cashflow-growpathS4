import { sql } from "drizzle-orm";
import { requireRole } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { toCashflowSummary, type CashflowSummaryRow } from "@/lib/db/mappers";
import { settings } from "@/lib/db/schema";

interface DayAggRow extends CashflowSummaryRow {
  date: string;
}

interface HourRow {
  date: string;
  hour: number;
  income: string | number;
  expense: string | number;
}

function pad(hour: number): string {
  return String(hour).padStart(2, "0");
}

/** Bucket jam yang sama persis dengan grafik dashboard (07:00–15:00 WIB). */
const HOUR_BUCKETS = [
  { hour: 7, label: "07:00–08:00", axisLabel: "07" },
  ...Array.from({ length: 7 }, (_, index) => {
    const hour = index + 8;
    return {
      hour,
      label: `${pad(hour)}:00–${pad(hour + 1)}:00`,
      axisLabel: pad(hour),
    };
  }),
];

/**
 * Agregat untuk halaman Analytics & grafik per jam dashboard — dihitung di
 * SQL (bukan menyaring ribuan transaksi di browser). Mengembalikan kedua hari
 * acara sekaligus supaya ganti filter hari tidak perlu memanggil ulang.
 *
 * - `summary`: ringkasan pemasukan/pengeluaran per hari (bentuk calculateSummary)
 * - `revenue`/`count`: pemasukan tercatat per hari (grafik perbandingan harian)
 * - `hourly`: pemasukan/pengeluaran per jam 07:00–15:00 WIB
 */
export async function GET() {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const settingRows = await db.select().from(settings).limit(1);
  const dayOne = settingRows[0]?.eventDayOneDate ?? "2027-01-07";
  const dayTwo = settingRows[0]?.eventDayTwoDate ?? "2027-01-08";

  // Jendela waktu per hari WIB — pola yang sama dengan route categories.
  const dayWindow = sql`(
    (tt.created_at >= (${dayOne}::date::timestamp AT TIME ZONE 'Asia/Jakarta')
      AND tt.created_at < ((${dayOne}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta'))
    OR
    (tt.created_at >= (${dayTwo}::date::timestamp AT TIME ZONE 'Asia/Jakarta')
      AND tt.created_at < ((${dayTwo}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta'))
  )`;

  const [aggRows, hourRows] = await Promise.all([
    db.execute(sql`
      SELECT to_char((tt.created_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS date,
             CAST(COALESCE(SUM(tt.amount) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pemasukan'), 0) AS bigint) AS income,
             CAST(COALESCE(SUM(tt.amount) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pengeluaran'), 0) AS bigint) AS expense,
             CAST(COUNT(*) FILTER (WHERE tt.status = 'tercatat') AS integer) AS recorded,
             CAST(COUNT(*) FILTER (WHERE tt.status = 'dibatalkan') AS integer) AS cancelled,
             CAST(COUNT(*) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pemasukan') AS integer) AS income_count,
             CAST(COUNT(*) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pengeluaran') AS integer) AS expense_count
      FROM tenant_transactions tt
      WHERE ${dayWindow}
      GROUP BY 1
    `),
    db.execute(sql`
      SELECT to_char((tt.created_at AT TIME ZONE 'Asia/Jakarta')::date, 'YYYY-MM-DD') AS date,
             EXTRACT(hour FROM tt.created_at AT TIME ZONE 'Asia/Jakarta')::int AS hour,
             CAST(COALESCE(SUM(tt.amount) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pemasukan'), 0) AS bigint) AS income,
             CAST(COALESCE(SUM(tt.amount) FILTER (WHERE tt.status = 'tercatat' AND tt.type = 'pengeluaran'), 0) AS bigint) AS expense
      FROM tenant_transactions tt
      WHERE ${dayWindow}
      GROUP BY 1, 2
    `),
  ]);

  const hoursByDate = new Map<string, Map<number, { income: number; expense: number }>>();
  for (const row of hourRows as unknown as HourRow[]) {
    if (!hoursByDate.has(row.date)) hoursByDate.set(row.date, new Map());
    hoursByDate.get(row.date)!.set(Number(row.hour), {
      income: Number(row.income ?? 0),
      expense: Number(row.expense ?? 0),
    });
  }

  const days = [dayOne, dayTwo].map((date, index) => {
    const agg = (aggRows as unknown as DayAggRow[]).find((row) => row.date === date);
    const summary = toCashflowSummary(agg);
    const byHour = hoursByDate.get(date);
    return {
      day: index + 1,
      date,
      revenue: summary.totalIncome,
      count: summary.incomeCount,
      summary,
      hourly: HOUR_BUCKETS.map(({ hour, label, axisLabel }) => ({
        label,
        axisLabel,
        income: Number(byHour?.get(hour)?.income ?? 0),
        expense: Number(byHour?.get(hour)?.expense ?? 0),
      })),
    };
  });

  return Response.json({ days });
}
