import { sql } from "drizzle-orm";
import { requireRole } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { clusterEnum, settings } from "@/lib/db/schema";

interface CategoryRow {
  category: string | null;
  total: string | number;
  count: string | number;
}

/**
 * Performa per kategori usaha (klaster tenant) untuk grafik Analytics —
 * pemasukan berstatus `tercatat` saja, dihitung di SQL, bukan di browser.
 */
export async function GET(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const requestedDay = new URL(request.url).searchParams.get("day") ?? "all";
  if (requestedDay !== "all" && requestedDay !== "1" && requestedDay !== "2") {
    return Response.json({ error: "Pilihan hari tidak valid." }, { status: 400 });
  }
  const settingRows = await db.select().from(settings).limit(1);
  const dayOne = settingRows[0]?.eventDayOneDate ?? "2027-01-07";
  const dayTwo = settingRows[0]?.eventDayTwoDate ?? "2027-01-08";
  const dateFilter = requestedDay === "all"
    ? sql`(
        (tt.created_at >= (${dayOne}::date::timestamp AT TIME ZONE 'Asia/Jakarta')
          AND tt.created_at < ((${dayOne}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta'))
        OR
        (tt.created_at >= (${dayTwo}::date::timestamp AT TIME ZONE 'Asia/Jakarta')
          AND tt.created_at < ((${dayTwo}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta'))
      )`
    : (() => {
        const date = requestedDay === "1" ? dayOne : dayTwo;
        return sql`tt.created_at >= (${date}::date::timestamp AT TIME ZONE 'Asia/Jakarta')
          AND tt.created_at < ((${date}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')`;
      })();

  const rows = (await db.execute(sql`
    SELECT t.cluster AS category,
           CAST(COALESCE(SUM(tt.amount), 0) AS bigint) AS total,
           CAST(COUNT(*) AS integer) AS count
    FROM tenant_transactions tt
    JOIN tenants t ON t.id = tt.tenant_id
    WHERE tt.type = 'pemasukan' AND tt.status = 'tercatat' AND ${dateFilter}
    GROUP BY t.cluster
  `)) as unknown as CategoryRow[];

  const byCategory = new Map<string, CategoryRow>();
  for (const row of rows) byCategory.set(row.category ?? "", row);

  // Semua kategori selalu tampil; yang belum ada transaksinya bernilai 0.
  const categories: Array<{ category: string; total: number; count: number }> =
    clusterEnum.enumValues.map((name) => ({
      category: name,
      total: Number(byCategory.get(name)?.total ?? 0),
      count: Number(byCategory.get(name)?.count ?? 0),
    }));

  // Tenant tanpa klaster tetap muncul supaya pemasukannya tidak hilang diam-diam.
  const unknown = byCategory.get("");
  if (unknown) {
    categories.push({
      category: "Belum ditentukan",
      total: Number(unknown.total),
      count: Number(unknown.count),
    });
  }

  categories.sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));

  return Response.json({ categories });
}
