"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowRight, ArrowLeft } from "lucide-react";
import Link from "next/link";

type LoginRole = "owner" | "assistant";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [role, setRole] = useState<LoginRole>("owner");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      return toast.error(
        role === "assistant" ? "조교 비밀번호를 입력해주세요." : "관리자 비밀번호를 입력해주세요."
      );
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "인증 실패");
        return;
      }
      toast.success(role === "assistant" ? "조교 계정으로 로그인했습니다." : "관리자 인증 성공");
      const redirect = searchParams.get("redirect");
      const safeRedirect =
        redirect && redirect.startsWith("/admin") && !(role === "assistant" && redirect.startsWith("/admin/finance"))
          ? redirect
          : "/admin";
      router.push(safeRedirect);
    } catch {
      toast.error("오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Role Selector (강사 vs 조교) */}
      <div className="grid grid-cols-2 border border-[#D4D6DC]">
        <button
          type="button"
          onClick={() => {
            setRole("owner");
            setPassword("");
          }}
          className={`py-2.5 text-[12.5px] font-bold transition-colors cursor-pointer ${
            role === "owner"
              ? "bg-[#111113] text-white"
              : "bg-white text-[#555555] hover:bg-[#F4F5F7]"
          }`}
        >
          강사 (김웅기T)
        </button>
        <button
          type="button"
          onClick={() => {
            setRole("assistant");
            setPassword("");
          }}
          className={`py-2.5 text-[12.5px] font-bold border-l border-[#D4D6DC] transition-colors cursor-pointer ${
            role === "assistant"
              ? "bg-[#111113] text-white"
              : "bg-white text-[#555555] hover:bg-[#F4F5F7]"
          }`}
        >
          조교 계정
        </button>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-[#666666] mb-2 uppercase tracking-[0.08em]">
          {role === "assistant" ? "ASSISTANT PASSWORD · 조교 암호" : "MASTER PASSWORD · 강사 암호"}
        </label>
        <input
          type="password"
          placeholder={role === "assistant" ? "조교 암호를 입력하세요" : "관리자 암호를 입력하세요"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          className="w-full bg-white border-b border-[#D4D6DC] focus:border-[#111113] py-3 text-[15px] font-medium text-[#08090A] placeholder:text-[#888888] focus:outline-none transition-colors"
        />
        {role === "assistant" && (
          <p className="text-[11px] text-[#777777] mt-2">
            조교 계정은 출결·단어·과제·클리닉·시험·원생·자료실 관리가 가능하며 매출/정산 메뉴는 숨김 처리됩니다.
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-[#111113] hover:bg-[#333333] text-white py-3.5 px-5 text-[13.5px] font-medium flex items-center justify-between disabled:opacity-50 transition-colors cursor-pointer"
      >
        <span>
          {loading
            ? "인증 중..."
            : role === "assistant"
            ? "조교 콘솔 입장"
            : "관리자 콘솔 입장"}
        </span>
        <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
      </button>
    </form>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#E9EBEF] text-[#08090A] selection:bg-[#111113] selection:text-white">
      <div className="flex-1 flex items-center justify-center px-5 py-16">
        <div className="w-full max-w-[420px] bg-white border border-[#D4D6DC]">
          {/* Editorial Top Lockup */}
          <div className="px-8 pt-8 pb-6 border-b border-[#EEEEEE]">
            <Link href="/" className="inline-flex items-baseline gap-3">
              <span className="ja-wk-mark">WK</span>
              <span className="text-[12.5px] font-bold tracking-[0.16em] text-[#08090A]">
                WOONGKEY ENGLISH
              </span>
            </Link>
            <h1 className="ja-editorial-title mt-4 !text-[24px]">관리자 · 조교 로그인</h1>
            <p className="text-[12px] text-[#666666] mt-1">
              입시는이쌤 김웅기T 고등부 운영 콘솔
            </p>
          </div>

          {/* Form Body */}
          <div className="px-8 py-7">
            <Suspense fallback={null}>
              <AdminLoginForm />
            </Suspense>
          </div>

          {/* Footer Link */}
          <div className="px-8 py-4 border-t border-[#EEEEEE] bg-[#FAFAFB]">
            <Link
              href="/login"
              className="text-[12px] font-medium text-[#666666] hover:text-[#08090A] transition-colors inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>학생 로그인으로 돌아가기</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
