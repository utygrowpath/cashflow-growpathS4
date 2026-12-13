import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Menu dan Pemesanan | UTY Growpath Expo",
  description: "Lihat menu tenant dan kirim pesanan.",
};

export default function PublicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
