import { db } from "@/lib/db/client";
import { nextCode, uniqueSlug } from "@/lib/db/ids";
import { tenants, tenantTypeEnum, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { setSession } from "@/lib/auth/guard";
import { pgError } from "@/lib/db/errors";
import {
  BUSINESS_CATEGORIES,
  BUSINESS_CATEGORY_LABELS,
  type BusinessCategory,
} from "@/lib/tenant";

type TenantType = (typeof tenantTypeEnum.enumValues)[number];
const CATEGORY_VALUES = BUSINESS_CATEGORIES.map((item) => item.value) as readonly string[];

const fail = (error: string) => Response.json({ error }, { status: 400 });

function text(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === "string" ? (body[key] as string).trim() : "";
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail("Permintaan tidak valid.");
  }

  const tenantType = text(body, "tenantType");
  const npm = text(body, "npm");
  const prodi = text(body, "prodi");
  const name = text(body, "name");
  const businessName = text(body, "businessName");
  const phone = text(body, "phone");
  const category = text(body, "category");
  const email = text(body, "email").toLowerCase();
  const username = text(body, "username").toLowerCase();
  const password = text(body, "password");
  const confirmation = text(body, "confirmation");

  if (!(tenantTypeEnum.enumValues as readonly string[]).includes(tenantType)) {
    return fail("Pilih jenis tenant terlebih dahulu.");
  }
  if (tenantType === "kwu" && (npm.length < 2 || !/^\d+$/.test(npm))) {
    return fail("NPM minimal 2 digit dan hanya boleh berisi angka.");
  }
  if (tenantType === "kwu" && prodi.length < 2) return fail("Program studi minimal 2 karakter.");
  if (name.length < 2) return fail("Nama pemilik minimal 2 karakter.");
  if (businessName.length < 2) return fail("Nama usaha minimal 2 karakter.");
  if (!phone) return fail("No. telepon wajib diisi.");
  if (!/^\d+$/.test(phone)) return fail("No. telepon hanya boleh berisi angka.");
  if (!CATEGORY_VALUES.includes(category)) return fail("Pilih kategori usaha terlebih dahulu.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Format email tidak valid.");
  if (username.length < 3) return fail("Username minimal 3 karakter.");
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return fail("Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung tanpa spasi.");
  }
  if (password.length < 8) return fail("Password minimal 8 karakter.");
  if (password !== confirmation) return fail("Konfirmasi password belum sama.");

  const businessCategory = category as BusinessCategory;
  const cluster = BUSINESS_CATEGORY_LABELS[businessCategory];

  const code = await nextCode("TNT", "TNT", 3);
  const slug = await uniqueSlug(businessName);
  const passwordHash = await hashPassword(password);

  // Satu percobaan ulang kalau slug keburu dipakai pendaftaran lain di detik yang sama.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { userId, tenantId } = await db.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({ role: "tenant", username, email, passwordHash })
          .returning({ id: users.id });

        const [tenant] = await tx
          .insert(tenants)
          .values({
            code,
            userId: user.id,
            tenantType: tenantType as TenantType,
            npm: tenantType === "kwu" ? npm : null,
            prodi: tenantType === "kwu" ? prodi : null,
            name: businessName,
            ownerName: name,
            phone,
            email,
            businessCategory,
            cluster,
            slug: attempt === 0 ? slug : `${slug}-${Date.now().toString(36)}`,
            status: "menunggu",
          })
          .returning({ id: tenants.id });

        return { userId: user.id, tenantId: tenant.id };
      });

      await setSession({ userId, role: "tenant", tenantId });
      return Response.json({ ok: true });
    } catch (error) {
      const constraint = pgError(error).constraint;
      if (constraint === "users_username_unique") {
        return Response.json(
          { error: "Username sudah digunakan. Silakan pilih username lain." },
          { status: 409 },
        );
      }
      if (constraint === "users_email_unique") {
        return Response.json(
          { error: "Email sudah terdaftar. Gunakan email lain atau masuk ke akun Anda." },
          { status: 409 },
        );
      }
      if (constraint === "tenants_slug_unique" && attempt === 0) continue;
      console.error("register gagal:", error);
      return Response.json({ error: "Pendaftaran gagal. Coba lagi." }, { status: 500 });
    }
  }

  return Response.json({ error: "Pendaftaran gagal. Coba lagi." }, { status: 500 });
}
