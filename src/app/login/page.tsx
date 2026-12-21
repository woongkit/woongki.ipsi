"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

function LoginForm() {
  const searchParams = useSearchParams();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return toast.error("학생 전화번호 뒷 4자리를 입력해 주세요.");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentCode: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "로그인 실패");
        return;
      }
      toast.success(`${data.name}님, 환영합니다!`);
      const redirect = searchParams.get("redirect") || "/";
      if (data.needsProfile) {
        window.location.href = `/profile/setup?redirect=${encodeURIComponent(redirect)}`;
      } else {
        window.location.href = redirect;
      }
    } catch {
      toast.error("오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className="block text-[11px] font-semibold text-[#666666] mb-2 uppercase tracking-[0.08em]">
          PHONE LAST 4 DIGITS · 학생 전화번호 뒷 4자리
        </label>
        <input
          type="text"
          inputMode="numeric"
          placeholder="예) 010-1234-5678 → 5678"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoFocus
          className="w-full bg-white border-b border-[#D4D6DC] focus:border-[#111113] py-3 text-[15px] font-medium text-[#08090A] placeholder:text-[#888888] focus:outline-none transition-colors wk-nums"
        />
        <p className="mt-2.5 text-[12px] text-[#666666] leading-relaxed">
          학생 본인 휴대폰 번호 <strong className="text-[#111113] font-semibold">뒷 4자리</strong>를 입력하면 바로 로그인됩니다.
          <span className="block text-[#888888] mt-0.5">
            (동일 번호가 있거나 접속이 안 될 경우 선생님께 문의해 주세요)
          </span>
        </p>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-[#111113] hover:bg-[#333333] text-white py-3.5 px-5 text-[13.5px] font-medium flex items-center justify-between disabled:opacity-50 transition-colors"
      >
        <span>{loading ? "접속 중..." : "학생 포털 접속하기"}</span>
        <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      {/* Top Minimal Obsidian Bar */}
      <header className="w-full h-[64px] bg-[#111113] text-white flex items-center">
        <div className="jp-container flex items-center justify-between">
          <Link href="/" className="wk-display text-[20px] font-bold tracking-[-0.5px]">
            WOONGKEY ENGLISH
          </Link>
          <Link
            href="/admin/login"
            className="text-[13px] text-white/75 hover:text-white inline-flex items-center gap-1 transition-colors"
          >
            <span>선생님 콘솔</span>
            <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center px-5 py-16">
        <div className="w-full max-w-[440px]">
          <div className="pb-8 border-b border-[#DDDDDD]">
            <p className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
              STUDENT PORTAL AUTH
            </p>
            <h1 className="mt-3 text-[36px] sm:text-[42px] font-bold tracking-[-0.035em] leading-none text-[#111113]">
              학생 로그인
            </h1>
            <p className="text-[14px] text-[#777777] mt-3">
              입시는이쌤 김웅기T 고등부 영어 학습 포털
            </p>
          </div>

          <div className="pt-8">
            <Suspense fallback={null}>
              <LoginForm />
            </Suspense>

            <div className="mt-8 pt-6 border-t border-[#EEEEEE] flex items-center justify-between text-[12.5px]">
              <Link
                href="/guide"
                className="text-[#555555] hover:text-[#111113] underline underline-offset-4 transition-colors"
              >
                처음 이용하시나요? 사이트 사용법 보기
              </Link>
              <Link
                href="/omr"
                className="text-[#555555] hover:text-[#111113] font-semibold transition-colors"
              >
                무로그인 OMR →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
