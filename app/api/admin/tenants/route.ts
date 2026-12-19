import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { pgError } from "@/lib/db/errors";
import { nextCode, uniqueSlug } from "@/lib/db/ids";
import { toTenant } from "@/lib/db/mappers";
import { clusterEnum, tenantStatusEnum, tenants } from "@/lib/db/schema";

type Cluster = (typeof clusterEnum.enumValues)[number];

export async function POST(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const boothCode = textField(body, "boothCode").toUpperCase();
  const name = textField(body, "name");
  const cluster = textField(body, "cluster");
  const ownerName = textField(body, "picName");
  const phone = textField(body, "contact") || "-";
  const email = textField(body, "email") || null;
  const feeAmount = body.feeAmount;
  const paid = body.paid === true;
  const requestedStatus = textField(body, "status");
  const status = (tenantStatusEnum.enumValues as readonly string[]).includes(requestedStatus)
    ? (requestedStatus as (typeof tenantStatusEnum.enumValues)[number])
    : paid
      ? "aktif"
      : "menunggu";

  if (boothCode.length < 2) return bad("Lengkapi Kode Booth (minimal 2 karakter).");
  if (name.length < 2) return bad("Nama tenant minimal 2 karakter.");
  if (ownerName.length < 2) return bad("Nama PIC minimal 2 karakter.");
  if (typeof feeAmount !== "number" || !Number.isInteger(feeAmount) || feeAmount < 0) {
    return bad("Nominal kontribusi harus berupa angka bulat 0 atau lebih.");
  }
  if (!(clusterEnum.enumValues as readonly string[]).includes(cluster)) {
    return bad("Pilih klaster tenant.");
  }

  const code = await nextCode("TNT", "TNT", 3);
  const slug = await uniqueSlug(name);

  try {
    const rows = await db
      .insert(tenants)
      .values({
        code,
        boothCode,
        name,
        cluster: cluster as Cluster,
        ownerName,
        phone,
        email,
        feeAmount,
        paid,
        status,
        slug,
      })
      .returning();
    return Response.json(toTenant(rows[0]), { status: 201 });
  } catch (error) {
    if (pgError(error).constraint === "tenants_booth_code_unique") {
      return bad("Kode booth sudah dipakai tenant lain.", 409);
    }
    throw error;
  }
}
