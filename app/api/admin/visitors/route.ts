import { bad } from "@/lib/api";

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
