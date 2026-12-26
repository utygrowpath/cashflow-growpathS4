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
 * Panggilan ini yang paling mahal (timeout 5s ke domain lain), jadi hasilnya
 * dibagi lewat cache pendek + satu fetch saja yang boleh jalan bersamaan:
 * tanpa ini, tiap request menambah antrean di bawah beban. Gagal = pakai data
 * terakhir (atau [] sekali), bukan daftar kosong mendadak tiap request.
 * shortcut: kalau daftar harus selalu live, turunkan VISITOR_TTL_MS atau
 * pindahkan ke push/webhook dari aplikasi pendaftaran.
 */
const VISITOR_TTL_MS = 15_000;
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
