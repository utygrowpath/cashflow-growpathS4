import { Suspense } from "react";
import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { tenants } from "@/lib/db/schema";
import { BuyerMenu } from "@/app/public/[tenantSlug]/BuyerMenu";
import { RoleLoadingSkeleton } from "@/app/components/RoleLoadingSkeleton";

interface PublicTenant {
  name: string;
  status: "aktif" | "menunggu" | "nonaktif";
}

/**
 * Halaman ini bergantung pada data tenant per slug (DB) — bukan kandidat
 * prerender, jadi minta Next memperlakukannya sebagai rute blocking.
 */
export const instant = false;

const findTenant = cache(async (slug: string): Promise<PublicTenant | null> => {
  const rows = await db
    .select({ name: tenants.name, status: tenants.status })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);
  return rows[0] ?? null;
});

export async function generateMetadata({
  params,
}: PageProps<"/public/[tenantSlug]">): Promise<Metadata> {
  const { tenantSlug } = await params;
  const tenant = await findTenant(tenantSlug);
  if (!tenant) return { title: "Menu tenant tidak ditemukan | UTY Growpath Expo" };
  if (tenant.status !== "aktif") return { title: "Menu belum tersedia | UTY Growpath Expo" };
  return { title: `Menu ${tenant.name} | UTY Growpath Expo` };
}

function UnavailableMenu() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl items-center px-5 py-12">
      <section className="w-full rounded-2xl border border-warm-border bg-soft-ivory p-6 text-center sm:p-8">
        <h1 className="text-xl font-semibold text-royal-navy">Menu belum tersedia</h1>
        <p className="mt-2 text-sm leading-6 text-descriptive">
          Tenant sedang menyiapkan atau menonaktifkan menu. Silakan coba lagi nanti.
        </p>
      </section>
    </main>
  );
}

async function BuyerMenuContent({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  const tenant = await findTenant(tenantSlug);
  if (!tenant) notFound();
  if (tenant.status !== "aktif") return <UnavailableMenu />;
  return <BuyerMenu tenantSlug={tenantSlug} />;
}

export default function BuyerMenuPage({
  params,
}: PageProps<"/public/[tenantSlug]">) {
  return (
    <Suspense
      fallback={<main className="mx-auto min-h-dvh max-w-3xl p-6"><RoleLoadingSkeleton layout="menu" label="Menu tenant" /></main>}
    >
      <BuyerMenuContent params={params} />
    </Suspense>
  );
}
