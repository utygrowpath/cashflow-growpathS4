import { eq, sql } from "drizzle-orm";
import { db } from "./client";
import { counters, tenants } from "./schema";

/**
 * Nomor urut atomik per key. Dipakai untuk TNT- dan nomor pesanan
 * per tenant ("order:{tenantId}"). Menggantikan pola lama `array.length + 1`
 * yang bentrok saat beberapa request masuk bersamaan.
 *
 * Dipanggil di luar transaksi bisnis: kalau transaksi gagal setelah nomor diambil,
 * nomor itu terlewat saja (gap) — tidak masalah karena nomor tidak harus rapat.
 */
export async function nextNumber(key: string): Promise<number> {
  const rows = await db
    .insert(counters)
    .values({ key, value: 1 })
    .onConflictDoUpdate({ target: counters.key, set: { value: sql`${counters.value} + 1` } })
    .returning({ value: counters.value });
  return rows[0].value;
}

export async function nextCode(key: string, prefix: string, pad: number): Promise<string> {
  return `${prefix}-${String(await nextNumber(key)).padStart(pad, "0")}`;
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/**
 * Slug unik untuk halaman publik /public/[slug]. Loop-nya kasar tapi aman:
 * index unique di DB tetap jadi penjaga terakhir kalau dua pendaftaran bersamaan.
 */
export async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name) || "tenant";
  for (let n = 1; n <= 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const taken = await db
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, slug))
      .limit(1);
    if (taken.length === 0) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}
