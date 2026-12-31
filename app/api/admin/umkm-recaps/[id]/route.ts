import { eq } from "drizzle-orm";
import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { umkmRecaps } from "@/lib/db/schema";
import {
  parseNonNegativeAmount,
  validateUmkmRecapForm,
  type EventDay,
  type UmkmRecapFormValues,
} from "@/lib/umkm-recap";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeDay(value: number): EventDay {
  return value === 2 ? 2 : 1;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");
  if (
    !("eventDay" in body) &&
    !("tenantName" in body) &&
    !("income" in body) &&
    !("expense" in body)
  ) {
    return bad("Tidak ada perubahan untuk disimpan.");
  }
  if ("eventDay" in body && body.eventDay !== 1 && body.eventDay !== 2) {
    return bad("Hari pelaksanaan tidak valid.");
  }

  const { id } = await params;
  if (!UUID_RE.test(id)) return bad("Rekap tidak ditemukan.", 404);
  const existing = await db
    .select()
    .from(umkmRecaps)
    .where(eq(umkmRecaps.id, id))
    .limit(1);
  if (!existing[0]) return bad("Rekap tidak ditemukan.", 404);
  const current = existing[0];

  // Gabung field yang dikirim dengan nilai tersimpan lalu validasi utuh —
  // aturan validasi tetap satu sumber (validateUmkmRecapForm).
  const values: UmkmRecapFormValues = {
    eventDay: "eventDay" in body ? normalizeDay(body.eventDay as number) : normalizeDay(current.eventDay),
    tenantName: "tenantName" in body ? textField(body, "tenantName") : current.tenantName,
    incomeRaw:
      "income" in body
        ? typeof body.income === "number"
          ? String(body.income)
          : ""
        : String(current.income),
    expenseRaw:
      "expense" in body
        ? typeof body.expense === "number"
          ? String(body.expense)
          : ""
        : String(current.expense),
  };
  const errors = validateUmkmRecapForm(values);
  const firstError = Object.values(errors)[0];
  if (firstError) return bad(firstError);

  const rows = await db
    .update(umkmRecaps)
    .set({
      eventDay: values.eventDay,
      tenantName: values.tenantName,
      income: parseNonNegativeAmount(values.incomeRaw)!,
      expense: parseNonNegativeAmount(values.expenseRaw, { allowEmpty: true })!,
      updatedAt: new Date(),
    })
    .where(eq(umkmRecaps.id, id))
    .returning();

  return Response.json(rows[0]);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!UUID_RE.test(id)) return bad("Rekap tidak ditemukan.", 404);
  const rows = await db
    .delete(umkmRecaps)
    .where(eq(umkmRecaps.id, id))
    .returning({ id: umkmRecaps.id });
  if (rows.length === 0) return bad("Rekap tidak ditemukan.", 404);

  return Response.json({ ok: true });
}
