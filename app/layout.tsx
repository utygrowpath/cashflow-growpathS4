import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Admin | UTY Growpath Expo",
  description:
    "Panel admin pencatatan dan pemantauan arus kas operasional hari pelaksanaan UTY Growpath Expo.",
  icons: {
    icon: "/logo/growpaths4.png?v=2",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-warm-cream text-charcoal font-sans">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
