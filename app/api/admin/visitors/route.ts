import { bad } from "@/lib/api";
import { requireRole } from "@/lib/auth/guard";
import { db } from "@/lib/db/client";
import { settings } from "@/lib/db/schema";
import { getWibDateAndHour } from "@/lib/event-time";
import { fetchVisitors, fetchVisitorsPage } from "@/lib/visitors";

/** Tanggal acara fallback — sama dengan default di aplikasi. */
const DEFAULT_EVENT_DATES = ["2027-01-07", "2027-01-08"];

/**
 * Daftar check-in untuk halaman /visitors — dipanggil saat halamannya dibuka.
 * Barisnya diteruskan ke API :3001 dengan limit + offset dari UI (10/30/50);
 * agregat (total & trafik per jam) dihitung server dari sapuan penuh yang
 * di-cache, supaya grafik tetap utuh walau tabel hanya memuat satu halaman.
 */
export async function GET(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const params = new URL(request.url).searchParams;
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(params.get("limit") ?? "", 10) || 10),
  );
  const offset = Math.max(0, Number.parseInt(params.get("offset") ?? "", 10) || 0);
  const query = (params.get("q") ?? "").trim().toLowerCase();

  // Sapuan penuh = sumber total/hourly/pencarian (cache 15s, dipakai juga
  // oleh bootstrap). Halaman baris = pass-through limit+offset ke :3001 —
  // kecuali sedang mencari: kemampuan pencarian API :3001 tidak pasti, jadi
  // filter nama dilakukan server atas sapuan (hasilnya tetap tepat).
  const [sweep, settingRows, pageRows] = await Promise.all([
    fetchVisitors(),
    db.select().from(settings).limit(1),
    query ? Promise.resolve(null) : fetchVisitorsPage(limit, offset),
  ]);

  const matched = query
    ? sweep.filter((visitor) => visitor.name.toLowerCase().includes(query))
    : sweep;
  const rows = (
    query
      ? matched.slice(offset, offset + limit)
      : pageRows ?? sweep.slice(offset, offset + limit)
  ).sort(
    (a, b) =>
      new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime(),
  );

  // Trafik per jam untuk kedua tanggal acara (grafik tidak ikut terpaginasi).
  const settingsRow = settingRows[0];
  const eventDates = [
    settingsRow?.eventDayOneDate ?? DEFAULT_EVENT_DATES[0],
    settingsRow?.eventDayTwoDate ?? DEFAULT_EVENT_DATES[1],
  ];
  const hourly: Record<string, Record<string, number>> = {
    [eventDates[0]]: {},
    [eventDates[1]]: {},
  };
  for (const visitor of sweep) {
    const { date, hour } = getWibDateAndHour(visitor.checkedInAt);
    const bucket = hourly[date];
    if (!bucket) continue;
    bucket[hour] = (bucket[hour] ?? 0) + 1;
  }

  return Response.json({
    visitors: rows,
    total: matched.length,
    totalAll: sweep.length,
    hourly,
  });
}

/**
 * Check-in manual tidak lagi disimpan di aplikasi ini — data peserta
 * sepenuhnya berasal dari aplikasi pendaftaran (UTYGROWPATH_APP_URL).
 * Form di halaman sengaja dibiarkan, jadi tombolnya menampilkan pesan ini.
 */
export async function POST() {
  return bad(
    "Check-in manual tidak dicatat di sini. Peserta tercatat di aplikasi pendaftaran.",
    400,
  );
}
