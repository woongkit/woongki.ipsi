"use client";

import { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardCheck,
  HelpCircle,
  LayoutDashboard,
  QrCode,
  Sparkles,
} from "lucide-react";
import { WK_CLASSES } from "@/lib/classes";

export function GuestInlineLogin({
  adminName,
}: {
  adminName?: string | null;
}) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      toast.error("학생 전화번호 뒷 4자리를 입력해 주세요.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentCode: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "로그인 정보를 찾을 수 없습니다.");
        return;
      }
      toast.success(`${data.name}님, 환영합니다!`);
      if (data.needsProfile) {
        window.location.href = `/profile/setup?redirect=${encodeURIComponent("/")}`;
      } else {
        window.location.href = "/";
      }
    } catch {
      toast.error("잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-[#F8F9FB] min-h-[calc(100vh-140px)] py-8 sm:py-14">
      <div className="jp-container max-w-2xl space-y-6">
        {adminName && (
          <Link
            href="/admin"
            className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#111113] text-white text-[13px] font-bold hover:bg-[#27272A] transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <LayoutDashboard className="w-4 h-4 text-emerald-400" />
              <span>{adminName} 접속 중 · 선생님 관리 콘솔로 이동</span>
            </span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </Link>
        )}

        {/* Main Student Login Card */}
        <div className="bg-white rounded-3xl border border-[#E4E4E7] shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6 sm:p-9 space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F4F5] text-[#111113] text-[11.5px] font-extrabold">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              김웅기 영어 · 학생 학습 포털
            </span>
            <h1 className="text-[26px] sm:text-[32px] font-black tracking-[-0.03em] text-[#111113] leading-tight">
              다음 수업까지 할 일을
              <br />
              한눈에 확인하세요
            </h1>
            <p className="text-[13.5px] sm:text-[14.5px] text-[#52525B] leading-relaxed">
              학생 휴대폰 번호 <strong className="text-[#111113]">뒷 4자리</strong>만 입력하면
              교재별 과제, OMR 제출 여부, 재시험 일정을 바로 확인할 수 있어요.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="student-code-input"
                className="block text-[12px] font-bold text-[#52525B]"
              >
                학생 전화번호 뒷 4자리
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="student-code-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="예) 5678"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="flex-1 h-13 px-4 rounded-2xl border-2 border-[#E4E4E7] focus:border-[#111113] bg-[#FAFAFB] focus:bg-white text-[18px] font-black tracking-[0.12em] text-[#111113] placeholder:text-[#A1A1AA] placeholder:tracking-normal placeholder:font-medium focus:outline-none transition-colors wk-nums"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="h-13 px-6 rounded-2xl bg-[#111113] hover:bg-[#27272A] text-white text-[15px] font-black inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
                >
                  <span>{loading ? "접속 중..." : "내 할 일 보기"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <p className="text-[12px] text-[#71717A]">
              동일 번호가 있거나 로그인이 안 되면 선생님께 말씀해 주세요.
            </p>
          </form>

          {/* No-Login Quick Shortcuts */}
          <div className="pt-4 border-t border-[#F1F1F4] space-y-2.5">
            <p className="text-[11.5px] font-bold text-[#71717A]">
              로그인 없이 바로 쓰기
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link
                href="/omr"
                className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-indigo-50/70 hover:bg-indigo-50 border border-indigo-200/80 text-[#111113] transition-colors group"
              >
                <span className="inline-flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white inline-flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-4 h-4" />
                  </span>
                  <span>
                    <span className="block text-[13.5px] font-black">실시간 OMR 제출</span>
                    <span className="block text-[11.5px] text-[#52525B]">
                      안티프리즈 · 미니모고 채점
                    </span>
                  </span>
                </span>
                <ArrowUpRight className="w-4 h-4 text-indigo-500 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </Link>

              <Link
                href="/vocab-check"
                className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-amber-50/70 hover:bg-amber-50 border border-amber-200/80 text-[#111113] transition-colors group"
              >
                <span className="inline-flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-amber-500 text-white inline-flex items-center justify-center shrink-0">
                    <QrCode className="w-4 h-4" />
                  </span>
                  <span>
                    <span className="block text-[13.5px] font-black">단어 오답 QR 입력</span>
                    <span className="block text-[11.5px] text-[#52525B]">
                      틀린 번호만 빠르게 기록
                    </span>
                  </span>
                </span>
                <ArrowUpRight className="w-4 h-4 text-amber-600 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </Link>
            </div>
          </div>
        </div>

        {/* Compact Class Schedule & Notice Shortcuts */}
        <div className="bg-white rounded-2xl border border-[#E4E4E7] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-black text-[#111113]">반별 공지 · 시간표 바로가기</p>
            <Link
              href="/guide"
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#71717A] hover:text-[#111113]"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>이용 안내</span>
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WK_CLASSES.map((cls) => (
              <Link
                key={cls.id}
                href={`/notice?class=${encodeURIComponent(cls.id)}`}
                className="p-3 rounded-xl bg-[#FAFAFB] hover:bg-[#F4F4F5] border border-[#EFEFF2] transition-colors space-y-0.5"
              >
                <span className="block text-[13.5px] font-black text-[#111113]">
                  {cls.id}
                </span>
                <span className="block text-[11px] text-[#71717A] leading-snug wk-nums">
                  {cls.schedule}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
