import type { Metadata } from "next";
import { TenantTransactions } from "@/app/tenant/transaksi/TenantTransactions";

export const metadata: Metadata = {
  title: "Transaksi Tenant | UTY Growpath Expo",
  description: "Pantau pemasukan dari pesanan dan catat pengeluaran tenant.",
};

export default function TenantTransactionsPage() {
  return <TenantTransactions />;
}
