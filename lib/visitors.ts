import type { VisitorLog } from "@/app/(admin)/lib/admin-store";

export interface PesertaRow {
  id: number;
  name: string;
  gender?: string;
  status: string;
  createdAt: string;
}

/**
 * Daftar peserta dibaca langsung dari aplikasi pendaftaran (bukan DB lokal).
 * Instansi ← status (mahasiswa/umum); Sesi tidak ada padanannya → "-";
 * semua baris dianggap check-in lewat aplikasi, jadi Metode = "QR Check-in".
 *
 * Panggilan ini yang paling mahal (timeout 5s per halaman ke domain lain),
 * jadi hasilnya dibagi lewat cache pendek + satu fetch saja yang boleh jalan
 * bersamaan: tanpa ini, tiap request menambah antrean di bawah beban. Gagal =
 * pakai data terakhir (atau [] sekali), bukan daftar kosong mendadak tiap
 * request. shortcut: kalau daftar harus selalu live, turunkan VISITOR_TTL_MS
 * atau pindahkan ke push/webhook dari aplikasi pendaftaran.
 */
const VISITOR_TTL_MS = 15_000;
/** Baris per halaman API /api/peserta (limit + offset disediakan API-nya). */
const VISITOR_PAGE_SIZE = 500;
let visitorCache: { at: number; data: VisitorLog[] } | null = null;
let visitorInFlight: Promise<VisitorLog[]> | null = null;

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
        // Tarik semua peserta bertahap pakai limit + offset sampai halaman
        // terakhir — satu request limit=500 diam-diam memotong data begitu
        // peserta melebihi 500.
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
        if (fetched) {
          next = rows.map((p) => ({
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
