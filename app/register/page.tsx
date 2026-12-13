import type { Metadata } from "next";
import { RegisterForm } from "@/app/register/RegisterForm";

export const metadata: Metadata = {
  title: "Daftar Tenant | UTY Growpath Expo",
  description: "Form pendaftaran akun tenant Growpath.",
};

export default function RegisterPage() {
  return <RegisterForm />;
}
