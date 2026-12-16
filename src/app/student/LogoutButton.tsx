"use client";

import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

export function LogoutButton() {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("로그아웃 되었습니다.");
    router.push("/login");
  };

  return (
    <button
      onClick={handleLogout}
      className="text-[12px] font-bold text-[#52525B] hover:text-[#111113] bg-[#F4F5F7] hover:bg-[#E5E7EB] border border-[#E5E7EB] rounded-full px-4 py-1.5 transition-colors"
    >
      로그아웃
    </button>
  );
}
