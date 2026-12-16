"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function AdminLogoutButton({ iconOnly = false }: { iconOnly?: boolean }) {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
  };

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={handleLogout}
        title="관리자 로그아웃"
        aria-label="관리자 로그아웃"
        className="ja-rail-btn"
      >
        <LogOut className="w-[18px] h-[18px]" strokeWidth={1.5} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#333333] hover:text-[#08090A] hover:bg-[#F4F5F7] transition-colors"
    >
      <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
      <span>로그아웃</span>
    </button>
  );
}
