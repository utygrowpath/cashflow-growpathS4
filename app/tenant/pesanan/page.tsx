import type { Metadata } from "next";
import { TenantOrders } from "@/app/tenant/pesanan/TenantOrders";

export const metadata: Metadata = {
  title: "Pesanan Tenant | UTY Growpath Expo",
  description: "Periksa pesanan masuk dan tandai pesanan berhasil untuk mencatat pemasukan.",
};

export default function TenantOrdersPage() {
  return <TenantOrders />;
}
