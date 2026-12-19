import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { toSettings } from "@/lib/db/mappers";
import { settings } from "@/lib/db/schema";

type SettingsPatch = Partial<typeof settings.$inferInsert>;

export async function PATCH(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const patch: SettingsPatch = {};
  const eventName = textField(body, "eventName");
  if (eventName) patch.eventName = eventName;
  const eventDateLabel = textField(body, "eventDateLabel");
  if (eventDateLabel) patch.eventDateLabel = eventDateLabel;
  const timezoneLabel = textField(body, "timezoneLabel");
  if (timezoneLabel) patch.timezoneLabel = timezoneLabel;
  if ("previewHideData" in body) {
    if (typeof body.previewHideData !== "boolean") return bad("Nilai toggle tidak valid.");
    patch.previewHideData = body.previewHideData;
  }
  if (Object.keys(patch).length === 0) return bad("Tidak ada perubahan untuk disimpan.");

  // Sekaligus membuat baris kalau belum ada, supaya PATCH tidak bergantung
  // pada apakah seed pernah dijalankan.
  const rows = await db
    .insert(settings)
    .values({ id: "main", ...patch })
    .onConflictDoUpdate({ target: settings.id, set: patch })
    .returning();

  return Response.json(toSettings(rows[0]));
}
