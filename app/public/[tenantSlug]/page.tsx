import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BuyerMenu } from "@/app/public/[tenantSlug]/BuyerMenu";

export function generateStaticParams() {
  return [{ tenantSlug: "kedai-padi" }];
}

export async function generateMetadata({ params }: PageProps<"/public/[tenantSlug]">): Promise<Metadata> {
  const { tenantSlug } = await params;
  if (tenantSlug !== "kedai-padi") return { title: "Menu tenant tidak ditemukan | UTY Growpath Expo" };
  return {
    title: "Menu Kedai Padi | UTY Growpath Expo",
  };
}

export default async function BuyerMenuPage({ params }: PageProps<"/public/[tenantSlug]">) {
  const { tenantSlug } = await params;
  if (tenantSlug !== "kedai-padi") notFound();
  return <BuyerMenu tenantSlug={tenantSlug} />;
}
