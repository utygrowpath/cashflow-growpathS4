import type { VisitorLog } from "@/app/(admin)/lib/admin-store";

export interface PesertaRow {
  id: number;
  name: string;
  gender?: string;
  status: string;
  createdAt: string;
}

function toVisitorLog(p: PesertaRow): VisitorLog {
  return {
    id: String(p.id),
    name: p.name,
    gender: p.gender || "-",
    affiliation: p.status || "-",
    session: "-",
    checkedInAt: p.createdAt,
    method: "QR Check-in" as const,
  };
}

/**
 * Daftar peserta dibaca langsung dari aplikasi pendaftaran (bukan DB lokal).
 * Instansi ← status (mahasiswa/umum); Sesi tidak ada padanannya → "-";
 * semua baris dianggap check-in lewat aplikasi, jadi Metode = "QR Check-in".
 *
 * Dua pintu masuk:
 * - fetchVisitorsPage(limit, offset) — dipakai halaman /visitors; meneruskan
 *   paginasi UI (10/30/50 baris) ke API :3001 apa adanya.
 * - fetchVisitors() — sapuan penuh (limit+offset sampai habis) untuk agregat
 *   yang butuh SEMUA baris: metrik dashboard, total, trafik per jam, pencarian.
 *   Paling mahal (timeout 5s per halaman), jadi dibagi lewat cache pendek +
 *   satu fetch saja yang boleh jalan bersamaan. Gagal = pakai data terakhir
 *   (atau [] sekali), bukan daftar kosong mendadak tiap request.
 *   shortcut: kalau daftar harus selalu live, turunkan VISITOR_TTL_MS atau
 *   pindahkan ke push/webhook dari aplikasi pendaftaran.
 */
const VISITOR_TTL_MS = 15_000;
/** Baris per halaman API /api/peserta (limit + offset disediakan API-nya). */
const VISITOR_PAGE_SIZE = 500;
let visitorCache: { at: number; data: VisitorLog[] } | null = null;
let visitorInFlight: Promise<VisitorLog[]> | null = null;

/**
 * Satu halaman baris peserta dari API :3001 (limit + offset diteruskan).
 * null = gagal memanggil (berbeda dari [] yang berarti memang kosong).
 */
export async function fetchVisitorsPage(
  limit: number,
  offset: number,
): Promise<VisitorLog[] | null> {
  try {
    const base = process.env.UTYGROWPATH_APP_URL?.replace(/\/$/, "");
    if (!base) return [];
    const res = await fetch(
      `${base}/api/peserta?limit=${limit}&offset=${offset}`,
      { cache: "no-store", signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { ok?: boolean; data?: PesertaRow[] };
    if (!body.ok || !Array.isArray(body.data)) return null;
    return body.data.map(toVisitorLog);
  } catch {
    return null;
  }
}

/** Sapuan penuh semua peserta (limit + offset sampai halaman terakhir). */
export async function fetchVisitors(): Promise<VisitorLog[]> {
  if (visitorCache && Date.now() - visitorCache.at < VISITOR_TTL_MS) {
    return visitorCache.data;
  }
  if (visitorInFlight) return visitorInFlight;

  visitorInFlight = (async () => {
    let next = visitorCache?.data ?? [];
    try {
      const base = process.env.UTYGROWPATH_APP_URL?.replace(/\/$/, "");
      if (base) {
        const rows: PesertaRow[] = [];
        let fetched = false;
        for (let offset = 0; ; offset += VISITOR_PAGE_SIZE) {
          const res = await fetch(
            `${base}/api/peserta?limit=${VISITOR_PAGE_SIZE}&offset=${offset}`,
            {
              cache: "no-store",
              signal: AbortSignal.timeout(5000),
            },
          );
          if (!res.ok) break;
          const body = (await res.json()) as { ok?: boolean; data?: PesertaRow[] };
          if (!body.ok || !Array.isArray(body.data)) break;
          fetched = true;
          const batch = body.data;
          rows.push(...batch);
          // Halaman terakhir = baris kurang dari limit.
          if (batch.length < VISITOR_PAGE_SIZE) break;
          // Pengaman: offset diabaikan kalau halaman berikutnya berisi baris
          // yang sama persis — berhenti supaya baris tidak tergandakan.
          if (offset > 0 && batch[0]?.id === rows[0]?.id) break;
        }
        if (fetched) next = rows.map(toVisitorLog);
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
