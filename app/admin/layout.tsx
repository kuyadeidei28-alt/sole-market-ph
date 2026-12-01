import type { Metadata } from "next";
import AdminShell from "./admin-shell";

export const metadata: Metadata = {
  title: "SOLE MARKET PH | Admin App",
  description: "SOLE MARKET PH administration workspace.",
  manifest: "/sole-admin.webmanifest",
  appleWebApp: { capable: true, title: "SOLE ADMIN", statusBarStyle: "default" },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
