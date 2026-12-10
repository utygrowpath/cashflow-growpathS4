import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Beranda Penjual | UTY Growpath Expo",
  description:
    "Ringkasan cashflow dan aktivitas tenant UTY Growpath Expo.",
};

export default function SellerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
