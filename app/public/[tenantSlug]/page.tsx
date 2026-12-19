import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { tenants } from "@/lib/db/schema";
import { BuyerMenu } from "@/app/public/[tenantSlug]/BuyerMenu";

/**
 * Halaman ini bergantung pada data tenant per slug (DB) — bukan kandidat
 * prerender, jadi minta Next memperlakukannya sebagai rute blocking.
 */
export const instant = false;

async function findTenantName(slug: string): Promise<string | null> {
  const rows = await db
    .select({ name: tenants.name })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);
  return rows[0]?.name ?? null;
}

export async function generateMetadata({
  params,
}: PageProps<"/public/[tenantSlug]">): Promise<Metadata> {
  const { tenantSlug } = await params;
  const name = await findTenantName(tenantSlug);
  if (!name) return { title: "Menu tenant tidak ditemukan | UTY Growpath Expo" };
  return { title: `Menu ${name} | UTY Growpath Expo` };
}

async function BuyerMenuContent({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  if (!(await findTenantName(tenantSlug))) notFound();
  return <BuyerMenu tenantSlug={tenantSlug} />;
}

export default function BuyerMenuPage({
  params,
}: PageProps<"/public/[tenantSlug]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl p-6 text-center text-sm text-descriptive">
          Memuat menu tenant...
        </div>
      }
    >
      <BuyerMenuContent params={params} />
    </Suspense>
  );
}
