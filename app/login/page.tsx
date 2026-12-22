import type { Metadata } from "next";
import { LoginPortal } from "@/app/login/LoginPortal";

export const metadata: Metadata = {
  title: "Masuk Tenant | UTY Growpath Expo",
  description: "Masuk ke akun Tenant UTY Growpath Expo.",
};

export default function LoginPage() {
  return <LoginPortal role="tenant" />;
}
