import { AdminShell } from "@/app/(admin)/components/AdminShell";

export default function AdminLayout({ children }: LayoutProps<"/">) {
  return <AdminShell>{children}</AdminShell>;
}
