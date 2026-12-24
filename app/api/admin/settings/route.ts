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
  for (const field of ["eventDayOneDate", "eventDayTwoDate"] as const) {
    if (!(field in body)) continue;
    const value = body[field];
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return bad("Tanggal acara harus berformat YYYY-MM-DD.");
    }
    const parsed = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      return bad("Tanggal acara tidak valid.");
    }
    patch[field] = value;
  }
  const current = await db.select().from(settings).limit(1);
  const dayOne = patch.eventDayOneDate ?? current[0]?.eventDayOneDate ?? "2027-01-07";
  const dayTwo = patch.eventDayTwoDate ?? current[0]?.eventDayTwoDate ?? "2027-01-08";
  if (dayOne >= dayTwo) return bad("Tanggal Hari 2 harus setelah tanggal Hari 1.");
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
