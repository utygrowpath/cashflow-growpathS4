import type { Metadata } from "next";
import { TenantProducts } from "@/app/tenant/produk/TenantProducts";

export const metadata: Metadata = {
  title: "Produk Tenant | UTY Growpath Expo",
  description: "Kelola produk, harga, stok, kategori, dan status penjualan tenant.",
};

export default function ProductsPage() {
  return <TenantProducts />;
}
