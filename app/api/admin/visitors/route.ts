import { bad } from "@/lib/api";
import { requireRole } from "@/lib/auth/guard";
import { fetchVisitors } from "@/lib/visitors";

/**
 * Daftar check-in peserta — hanya dipanggil saat halaman /visitors dibuka,
 * bukan ikut bootstrap dashboard.
 */
export async function GET() {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  return Response.json({ visitors: await fetchVisitors() });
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
