import { asc, eq } from "drizzle-orm";
import { requireRole } from "@/lib/auth/guard";
import { bad, readJson, textField } from "@/lib/api";
import { db } from "@/lib/db/client";
import { pgError } from "@/lib/db/errors";
import { nextCode, uniqueSlug } from "@/lib/db/ids";
import { toTenant } from "@/lib/db/mappers";
import { clusterEnum, products, tenantStatusEnum, tenantTypeEnum, tenants, users } from "@/lib/db/schema";
import { LABEL_TO_BUSINESS_CATEGORY, type BusinessCategoryLabel } from "@/lib/tenant";

type Cluster = (typeof clusterEnum.enumValues)[number];
type TenantType = (typeof tenantTypeEnum.enumValues)[number];

/**
 * Daftar tenant untuk halaman Tenants & QR Generator — dipanggil saat
 * halamannya dibuka, bukan ikut bootstrap dashboard.
 */
export async function GET() {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const [tenantRows, productTenantRows] = await Promise.all([
    db
      .select({ tenant: tenants, username: users.username })
      .from(tenants)
      .leftJoin(users, eq(tenants.userId, users.id))
      .orderBy(asc(tenants.code)),
    db.selectDistinct({ tenantId: products.tenantId }).from(products),
  ]);
  const tenantsWithProducts = new Set(productTenantRows.map((row) => row.tenantId));

  return Response.json({
    tenants: tenantRows.map((row) =>
      toTenant(row.tenant, row.username, tenantsWithProducts.has(row.tenant.id)),
    ),
  });
}

export async function POST(request: Request) {
  const auth = await requireRole("admin");
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return bad("Permintaan tidak valid.");

  const boothCode = textField(body, "boothCode").toUpperCase() || null;
  let tenantNumber: number | null = null;
  const name = textField(body, "name");
  const cluster = textField(body, "cluster");
  const ownerName = textField(body, "picName");
  const username = textField(body, "username").toLowerCase();
  const tenantType = textField(body, "tenantType");
  const npm = textField(body, "npm");
  const prodi = textField(body, "prodi");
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

  if (body.tenantNumber !== undefined && body.tenantNumber !== null) {
    if (typeof body.tenantNumber !== "number" || !Number.isSafeInteger(body.tenantNumber) || body.tenantNumber < 1) {
      return bad("Nomor tenant harus berupa bilangan bulat positif.");
    }
    tenantNumber = body.tenantNumber;
  }
  if (name.length < 2) return bad("Nama tenant minimal 2 karakter.");
  if (ownerName.length < 2) return bad("Nama PIC minimal 2 karakter.");
  if (username && username.length < 3) return bad("Username minimal 3 karakter.");
  if (!(tenantTypeEnum.enumValues as readonly string[]).includes(tenantType)) {
    return bad("Pilih jenis tenant.");
  }
  if (tenantType === "kwu" && (npm.length < 2 || prodi.length < 2)) {
    return bad("Lengkapi NPM dan program studi untuk Tenant KWU.");
  }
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
        tenantNumber,
        tenantType: tenantType as TenantType,
        npm: tenantType === "kwu" ? npm : null,
        prodi: tenantType === "kwu" ? prodi : null,
        username: username || null,
        name,
        cluster: cluster as Cluster,
        businessCategory: LABEL_TO_BUSINESS_CATEGORY[cluster as BusinessCategoryLabel],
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
    const constraint = pgError(error).constraint;
    if (constraint === "tenants_booth_code_unique") {
      return bad("Kode booth sudah dipakai tenant lain.", 409);
    }
    if (constraint === "tenants_tenant_number_unique") {
      return bad("Nomor tenant sudah dipakai tenant lain.", 409);
    }
    if (constraint === "tenants_username_unique") {
      return bad("Username sudah dipakai tenant lain.", 409);
    }
    throw error;
  }
}
