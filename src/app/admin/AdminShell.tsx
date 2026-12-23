"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import toast from "react-hot-toast";
import {
  LayoutGrid,
  ListChecks,
  CalendarCheck,
  ClipboardCheck,
  Users,
  FileText,
  Calculator,
  Printer,
  Link2,
} from "lucide-react";
import { AdminLogoutButton } from "./AdminLogoutButton";

const RAIL_ITEMS = [
  {
    label: "성적 및 오답 분석",
    href: "/admin",
    icon: LayoutGrid,
    match: (p: string) =>
      p === "/admin" ||
      p.startsWith("/admin/omr") ||
      p.startsWith("/admin/vocab-check") ||
      p.startsWith("/admin/vocab-print") ||
      p.startsWith("/admin/results") ||
      p.startsWith("/admin/exams") ||
      p.startsWith("/admin/level-test") ||
      p.startsWith("/admin/wrongnote"),
  },
  {
    label: "조교 당일 업무",
    href: "/admin/ta-tasks",
    icon: ListChecks,
    match: (p: string) => p.startsWith("/admin/ta-tasks"),
  },
  {
    label: "출결 관리",
    href: "/admin/attendance",
    icon: CalendarCheck,
    match: (p: string) => p.startsWith("/admin/attendance"),
  },
  {
    label: "피드백 / 클리닉",
    href: "/admin/clinic",
    icon: ClipboardCheck,
    match: (p: string) =>
      p.startsWith("/admin/clinic") && !p.startsWith("/admin/clinic-feedback"),
  },
  {
    label: "원생 / 반 관리",
    href: "/admin/onboarding",
    icon: Users,
    match: (p: string) =>
      p.startsWith("/admin/onboarding") || p.startsWith("/admin/students"),
  },
  {
    label: "자료 / 영상 / 공지",
    href: "/admin/resources",
    icon: FileText,
    match: (p: string) =>
      p.startsWith("/admin/resources") ||
      p.startsWith("/admin/lecture") ||
      p.startsWith("/admin/notice") ||
      p.startsWith("/admin/homework"),
  },
  {
    label: "매출 / 정산",
    href: "/admin/finance",
    icon: Calculator,
    match: (p: string) => p.startsWith("/admin/finance"),
  },
];

const SUB_BARS: Array<{
  match: (p: string) => boolean;
  items: Array<{ label: string; href: string }>;
}> = [
  {
    match: (p) =>
      p.startsWith("/admin/omr") ||
      p.startsWith("/admin/vocab-check") ||
      p.startsWith("/admin/vocab-print") ||
      p.startsWith("/admin/exams") ||
      p.startsWith("/admin/level-test") ||
      p.startsWith("/admin/results") ||
      p.startsWith("/admin/wrongnote"),
    items: [
      { label: "실시간 웹 OMR · 오답률", href: "/admin/omr" },
      { label: "단어시험 출력기 (Day 선택)", href: "/admin/vocab-print" },
      { label: "단어 오답 QR · 번호 집계", href: "/admin/vocab-check" },
      { label: "레벨테스트 QR · 채점", href: "/admin/level-test" },
      { label: "시험 · QR OMR", href: "/admin/exams" },
      { label: "＋ 새 시험 만들기", href: "/admin/exams/new" },
      { label: "결과 · 석차 조회", href: "/admin/results" },
      { label: "오답 아카이브 출력", href: "/admin/wrongnote" },
    ],
  },
  {
    match: (p) =>
      p.startsWith("/admin/onboarding") || p.startsWith("/admin/students"),
    items: [
      { label: "3초 등록 · .vcf · 온보딩", href: "/admin/onboarding" },
      { label: "전체 원생 목록 · 수정", href: "/admin/students" },
    ],
  },
  {
    match: (p) =>
      p.startsWith("/admin/resources") ||
      p.startsWith("/admin/lecture") ||
      p.startsWith("/admin/notice") ||
      p.startsWith("/admin/homework"),
    items: [
      { label: "반별 자료실", href: "/admin/resources" },
      { label: "복습 영상", href: "/admin/lecture" },
      { label: "공지사항", href: "/admin/notice" },
      { label: "과제 OMR", href: "/admin/homework" },
    ],
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [updatedStamp, setUpdatedStamp] = useState("");
  const [isAssistant, setIsAssistant] = useState(false);

  useEffect(() => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const min = String(now.getMinutes()).padStart(2, "0");
    setUpdatedStamp(`${yyyy}-${mm}-${dd} ${hh}:${min}`);
    if (typeof document !== "undefined") {
      setIsAssistant(document.cookie.includes("admin_role_ui=assistant"));
    }
  }, [pathname]);

  const visibleRailItems = isAssistant
    ? RAIL_ITEMS.filter((item) => item.href !== "/admin/finance")
    : RAIL_ITEMS;

  if (!pathname || pathname.startsWith("/admin/login")) {
    return <>{children}</>;
  }

  const activeSubBar = SUB_BARS.find((group) => group.match(pathname));

  const handleCopyLink = async () => {
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      await navigator.clipboard.writeText(origin);
      toast.success("학생 포털 링크를 복사했습니다.");
    } catch {
      toast.error("링크 복사에 실패했습니다.");
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") window.print();
  };

  return (
    <div className="admin-theme ja-shell selection:bg-[#111113] selection:text-white">
      {/* ── Left 48px Obsidian Navigation Rail (1:1 Juice AI) ── */}
      <aside className="ja-rail print:hidden" aria-label="주 탐색">
        <div className="flex flex-col items-center gap-5 w-full">
          <Link href="/admin" className="ja-rail-brand" title="WOONGKEY ENGLISH">
            WK
          </Link>

          <nav className="flex flex-col items-center gap-1.5 w-full">
            {visibleRailItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  className={`ja-rail-btn ${active ? "active" : ""}`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={1.5} />
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-1.5 w-full pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={handlePrint}
            title="인쇄 / PDF"
            aria-label="인쇄 / PDF"
            className="ja-rail-btn"
          >
            <Printer className="w-[17px] h-[17px]" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            title="링크복사"
            aria-label="링크복사"
            className="ja-rail-btn"
          >
            <Link2 className="w-[17px] h-[17px]" strokeWidth={1.5} />
          </button>
          <AdminLogoutButton iconOnly />
        </div>
      </aside>

      {/* ── Cool-Gray Canvas Framing Pure White Editorial Sheet ── */}
      <div className="ja-canvas-area">
        <div className="ja-sheet">
          {/* Top Editorial Header (1:1 Juice AI) */}
          <header className="print:hidden">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 px-5 sm:px-8 pt-6 pb-5">
              <div className="flex flex-col gap-1.5">
                <Link href="/admin" className="inline-flex items-baseline gap-3">
                  <span className="ja-wk-mark">WK</span>
                  <span className="text-[13px] font-bold tracking-[0.16em] text-[#08090A]">
                    WOONGKEY ENGLISH
                  </span>
                </Link>
                <div className="flex items-center gap-2.5 text-[11px] text-[#666666] tracking-[0.04em] wk-nums">
                  <strong className="font-bold text-[#08090A]">UPDATED</strong>
                  <span>{updatedStamp}</span>
                </div>
              </div>

              <div className="flex flex-col md:items-end gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link
                    href="/"
                    className="text-[12px] font-medium text-[#08090A] px-2.5 py-1.5 hover:bg-[#F4F5F7] transition-colors"
                  >
                    학생 페이지
                  </Link>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="text-[12px] font-medium text-[#08090A] px-2.5 py-1.5 hover:bg-[#F4F5F7] transition-colors"
                  >
                    인쇄/PDF
                  </button>
                  <Link
                    href="/admin/vocab-print"
                    className="inline-flex items-center gap-1 text-[12px] font-bold text-[#111113] bg-white border border-[#111113] px-3 py-1.5 hover:bg-[#111113] hover:text-white transition-colors"
                  >
                    단어시험 출력
                  </Link>
                  <Link
                    href="/admin/vocab-check"
                    className="inline-flex items-center gap-1 text-[12px] font-bold text-[#111113] bg-white border border-[#111113] px-3 py-1.5 hover:bg-[#111113] hover:text-white transition-colors"
                  >
                    단어 오답 QR
                  </Link>
                  <Link
                    href="/admin/omr"
                    className="inline-flex items-center gap-1 text-[12px] font-bold text-[#111113] bg-[#F4F5F7] border border-[#111113] px-3 py-1.5 hover:bg-[#111113] hover:text-white transition-colors"
                  >
                    실시간 OMR
                  </Link>
                  <Link
                    href="/admin/exams/new"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-white bg-[#111113] border border-[#111113] px-3 py-1.5 hover:opacity-85 transition-opacity"
                  >
                    ＋ 새 시험
                  </Link>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center text-[12px] font-medium text-[#08090A] bg-white border border-[#666666] hover:border-[#08090A] hover:bg-[#F4F5F7] px-3 py-1.5 transition-colors"
                  >
                    링크복사
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {isAssistant && (
                    <span className="inline-flex items-center text-[11px] font-bold px-2.5 py-1 bg-[#111113] text-white">
                      조교 모드
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 wk-chip-live w-fit">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#789B86]" />
                    <span>실시간 연동됨</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Editorial Serif Title Block */}
            <div className="px-5 sm:px-8 pt-4.5 pb-6 border-t border-[#EEEEEE] flex flex-wrap items-baseline justify-between gap-4">
              <h1 className="ja-editorial-title">WOONGKEY ENGLISH 고등부 학생관리 페이지</h1>
              <p className="text-[12px] font-medium text-[#666666] tracking-[0.01em]">
                입시는이쌤 김웅기T · 교하1 · 심학1 · 심학2 · 심학3
              </p>
            </div>

            {/* Primary Navigation Tabs (Flat Swiss Tabs) */}
            <nav
              className="px-5 sm:px-8 pb-4.5 border-b border-[#EEEEEE] flex items-center gap-1 flex-wrap"
              aria-label="관리 메뉴"
            >
              {visibleRailItems.map((tab) => {
                const active = tab.match(pathname);
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={`text-[12px] font-medium px-3.5 py-[7px] border transition-colors whitespace-nowrap ${
                      active
                        ? "bg-[#111113] text-white border-[#111113]"
                        : "text-[#333333] border-transparent hover:bg-[#F4F5F7] hover:text-[#08090A]"
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>

            {/* Optional Context Sub-bar */}
            {activeSubBar && (
              <div className="px-5 sm:px-8 py-2.5 border-b border-[#EEEEEE] bg-[#FAFAFB] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {activeSubBar.items.map((item) => {
                  const isCurrent =
                    pathname === item.href ||
                    (item.href !== "/admin/exams" &&
                      item.href !== "/admin/exams/new" &&
                      pathname.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`px-3 py-1 text-[11.5px] font-medium whitespace-nowrap border transition-colors ${
                        isCurrent
                          ? "bg-[#111113] text-white border-[#111113]"
                          : "bg-white text-[#555555] border-[#E5E7EB] hover:border-[#111113] hover:text-[#08090A]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </header>

          {/* Main Workspace Content */}
          <div className="flex-1 bg-white">{children}</div>
        </div>
      </div>
    </div>
  );
}
