import { requireRole } from "@/lib/auth/guard";
import { resetDemoData } from "@/lib/db/seed";

export async function POST() {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  await resetDemoData();
  return Response.json({ ok: true });
}
