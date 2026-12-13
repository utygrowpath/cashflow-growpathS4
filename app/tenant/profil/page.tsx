import type { Metadata } from "next";
import { TenantProfile } from "@/app/tenant/profil/TenantProfile";

export const metadata: Metadata = {
  title: "Profil Tenant | UTY Growpath Expo",
  description: "Informasi tenant dan ringkasan cashflow penjual.",
};

export default function TenantProfilePage() {
  return <TenantProfile />;
}
