import type { Metadata } from "next";
import { AdminShell } from "./AdminShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "선생님 관리 페이지 | WOONGKEY ENGLISH",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}
