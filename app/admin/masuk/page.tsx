import type { Metadata } from "next";
import { LoginPortal } from "@/app/login/LoginPortal";

export const metadata: Metadata = {
  title: "Masuk Admin | UTY Growpath Expo",
  description: "Masuk ke area admin UTY Growpath Expo.",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return <LoginPortal role="admin" />;
}
