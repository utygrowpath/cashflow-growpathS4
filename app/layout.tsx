import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AdminShell } from "@/components/AdminShell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Admin Cashflow — UTY Growpath Expo",
  description:
    "Panel admin pencatatan dan pemantauan arus kas operasional hari pelaksanaan UTY Growpath Expo.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-warm-cream text-charcoal font-sans">
        <AdminShell>{children}</AdminShell>
      </body>
    </html>
  );
}
