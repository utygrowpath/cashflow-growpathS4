import { clearSession } from "@/lib/auth/guard";

export async function POST() {
  await clearSession();
  return Response.json({ ok: true });
}
