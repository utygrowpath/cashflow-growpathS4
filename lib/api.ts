/** Respons galat standar untuk semua route handler. */
export function bad(error: string, status = 400): Response {
  return Response.json({ error }, { status });
}

/** Baca body JSON; `null` kalau bukan objek atau bukan JSON. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Ambil pesan galat untuk ditampilkan ke pengguna. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Terjadi kesalahan. Coba lagi.";
}

/** Ambil satu kolom teks dari body, sudah di-trim. Bukan string → string kosong. */
export function textField(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === "string" ? (body[key] as string).trim() : "";
}
