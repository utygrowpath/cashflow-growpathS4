import type { Metadata } from "next";
import { LoginPortal } from "@/app/login/LoginPortal";

export const metadata: Metadata = {
  title: "Masuk | UTY Growpath Expo",
  description: "Pilih area tenant atau admin untuk membuka dashboard demo Growpath.",
};

export default function LoginPage() {
  return <LoginPortal />;
}
