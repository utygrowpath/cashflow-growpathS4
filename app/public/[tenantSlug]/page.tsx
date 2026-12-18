import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BuyerMenu } from "@/app/public/[tenantSlug]/BuyerMenu";

const KNOWN_TENANTS: Record<string, string> = {
  "kedai-padi": "Kedai Padi",
  "kopi-nalar-yogyakarta": "Kopi Nalar Yogyakarta",
  "nusa-craft-studio": "Nusa Craft Studio",
};

export function generateStaticParams() {
  return Object.keys(KNOWN_TENANTS).map((tenantSlug) => ({ tenantSlug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/public/[tenantSlug]">): Promise<Metadata> {
  const { tenantSlug } = await params;
  const tenantName = KNOWN_TENANTS[tenantSlug];
  if (!tenantName) {
    return { title: "Menu tenant tidak ditemukan | UTY Growpath Expo" };
  }
  return {
    title: `Menu ${tenantName} | UTY Growpath Expo`,
  };
}

async function BuyerMenuContent({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  if (!KNOWN_TENANTS[tenantSlug]) notFound();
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
