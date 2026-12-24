"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function AdminLogoutButton({
  iconOnly = false,
  variant = "light",
}: {
  iconOnly?: boolean;
  variant?: "light" | "dark";
}) {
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
        className={
          variant === "dark"
            ? "ja-rail-btn"
            : "inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E4E4E7] text-[#52525B] hover:text-[#111113] hover:border-[#111113] bg-white transition-colors"
        }
      >
        <LogOut className="w-4 h-4" strokeWidth={1.7} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className={
        variant === "dark"
          ? "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] font-semibold text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          : "inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[#333333] hover:text-[#08090A] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
      }
    >
      <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
      <span>로그아웃</span>
    </button>
  );
}
