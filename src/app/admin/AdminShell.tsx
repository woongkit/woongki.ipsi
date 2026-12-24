"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import toast from "react-hot-toast";
import {
  LayoutGrid,
  ListChecks,
  BookOpenCheck,
  Send,
  Users,
  Calculator,
  Printer,
  Link2,
  ExternalLink,
} from "lucide-react";
import { AdminLogoutButton } from "./AdminLogoutButton";

interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
  icon: typeof LayoutGrid;
  match: (p: string) => boolean;
  teacherOnly?: boolean;
}

const RAIL_ITEMS: NavItem[] = [
  {
    label: "오늘의 수업",
    shortLabel: "오늘 수업",
    href: "/admin",
    icon: LayoutGrid,
    match: (p: string) =>
      p === "/admin" ||
      p.startsWith("/admin/attendance") ||
      (p.startsWith("/admin/clinic") && !p.startsWith("/admin/clinic-feedback")),
  },
  {
    label: "시험 · 단어",
    shortLabel: "시험·단어",
    href: "/admin/vocab-print",
    icon: BookOpenCheck,
    match: (p: string) =>
      p.startsWith("/admin/vocab-print") ||
      p.startsWith("/admin/vocab-check") ||
      p.startsWith("/admin/omr") ||
      p.startsWith("/admin/level-test"),
  },
  {
    label: "수업 배포",
    shortLabel: "수업 배포",
    href: "/admin/publish",
    icon: Send,
    match: (p: string) =>
      p.startsWith("/admin/publish") ||
      p.startsWith("/admin/notice") ||
      p.startsWith("/admin/resources") ||
      p.startsWith("/admin/lecture"),
  },
  {
    label: "조교 업무",
    shortLabel: "조교 업무",
    href: "/admin/ta-tasks",
    icon: ListChecks,
    match: (p: string) => p.startsWith("/admin/ta-tasks"),
  },
  {
    label: "원생 관리",
    shortLabel: "원생",
    href: "/admin/students",
    icon: Users,
    match: (p: string) =>
      p.startsWith("/admin/students") || p.startsWith("/admin/onboarding"),
  },
  {
    label: "매출 · 정산",
    shortLabel: "정산",
    href: "/admin/finance",
    icon: Calculator,
    match: (p: string) => p.startsWith("/admin/finance"),
    teacherOnly: true,
  },
];

const SUB_BARS: Array<{
  match: (p: string) => boolean;
  items: Array<{ label: string; href: string }>;
}> = [
  {
    match: (p) =>
      p === "/admin" ||
      p.startsWith("/admin/attendance") ||
      (p.startsWith("/admin/clinic") && !p.startsWith("/admin/clinic-feedback")),
    items: [
      { label: "오늘의 수업 입력 보드 (출결·단어·과제·클리닉)", href: "/admin" },
      { label: "학부모 피드백 · 단어 재시험", href: "/admin/clinic" },
      { label: "출결 캘린더", href: "/admin/attendance" },
    ],
  },
  {
    match: (p) =>
      p.startsWith("/admin/vocab-print") ||
      p.startsWith("/admin/vocab-check") ||
      p.startsWith("/admin/omr") ||
      p.startsWith("/admin/level-test"),
    items: [
      { label: "단어시험지 출력 (Day 선택)", href: "/admin/vocab-print" },
      { label: "단어 오답 QR · 집계", href: "/admin/vocab-check" },
      { label: "실시간 웹 OMR · 오답률", href: "/admin/omr" },
      { label: "레벨테스트 QR", href: "/admin/level-test" },
    ],
  },
  {
    match: (p) =>
      p.startsWith("/admin/publish") ||
      p.startsWith("/admin/notice") ||
      p.startsWith("/admin/resources") ||
      p.startsWith("/admin/lecture"),
    items: [
      { label: "＋ 수업 배포 통합 작성 (공지·자료·영상)", href: "/admin/publish" },
      { label: "공지사항 관리", href: "/admin/notice" },
      { label: "반별 자료실", href: "/admin/resources" },
      { label: "복습 영상", href: "/admin/lecture" },
    ],
  },
  {
    match: (p) =>
      p.startsWith("/admin/students") || p.startsWith("/admin/onboarding"),
    items: [
      { label: "전체 원생 목록 · 수정", href: "/admin/students" },
      { label: "신규생 3초 등록 · 안내문자", href: "/admin/onboarding" },
    ],
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [todayLabel, setTodayLabel] = useState("");
  const [isAssistant, setIsAssistant] = useState(false);

  useEffect(() => {
    const now = new Date();
    const days = ["일", "월", "화", "수", "목", "금", "토"];
    setTodayLabel(
      `${now.getMonth() + 1}/${now.getDate()}(${days[now.getDay()]})`
    );
    if (typeof document !== "undefined") {
      setIsAssistant(document.cookie.includes("admin_role_ui=assistant"));
    }
  }, [pathname]);

  const visibleNavItems = isAssistant
    ? RAIL_ITEMS.filter((item) => !item.teacherOnly)
    : RAIL_ITEMS;

  if (!pathname || pathname.startsWith("/admin/login")) {
    return <>{children}</>;
  }

  const activeNav = visibleNavItems.find((item) => item.match(pathname));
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
      {/* ── Desktop Left Obsidian Sidebar (Compact & Labeled) ── */}
      <aside
        className="hidden md:flex flex-col justify-between w-[188px] shrink-0 bg-[#111113] text-white border-r border-white/10 sticky top-0 h-screen print:hidden"
        aria-label="관리자 주 메뉴"
      >
        <div className="p-4 space-y-6">
          <Link href="/admin" className="block pb-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center bg-white text-[#111113] text-[10px] font-black px-1.5 py-0.5 tracking-wider">
                WK
              </span>
              <span className="text-[12px] font-black tracking-[0.08em] text-white">
                김웅기 영어
              </span>
            </div>
            <p className="text-[10.5px] text-white/55 mt-1.5 font-medium">
              {isAssistant ? "조교 운영 콘솔" : "강사 통합 콘솔"} · {todayLabel}
            </p>
          </Link>

          <nav className="space-y-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-bold transition-colors ${
                    active
                      ? "bg-white text-[#111113]"
                      : "text-white/75 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.8} />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 space-y-1">
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            <span>학생 포털 열기</span>
          </Link>
          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span>포털 링크 복사</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] font-semibold text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>현재 화면 인쇄</span>
          </button>
          <div className="pt-1">
            <AdminLogoutButton variant="dark" />
          </div>
        </div>
      </aside>

      {/* ── Main Content Column (Slim Single Context Bar + Workspace) ── */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#F8F9FA] pb-16 md:pb-0 print:pb-0 print:bg-white">
        <header className="sticky top-0 z-30 bg-white border-b border-[#E4E4E7] print:hidden">
          <div className="px-4 sm:px-6 h-13 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/admin"
                className="md:hidden inline-flex items-center justify-center bg-[#111113] text-white text-[10px] font-black px-1.5 py-0.5 shrink-0"
              >
                WK
              </Link>
              <span className="text-[14.5px] font-black text-[#111113] truncate">
                {activeNav?.label || "관리자 콘솔"}
              </span>
              {isAssistant && (
                <span className="px-2 py-0.5 bg-[#111113] text-white text-[10.5px] font-bold rounded">
                  조교 모드
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/admin/vocab-print"
                className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-[11.5px] font-bold border border-[#D4D4D8] hover:border-[#111113] text-[#111113] bg-white rounded-lg transition-colors"
              >
                단어시험 출력
              </Link>
              <Link
                href="/admin/publish"
                className="inline-flex items-center px-3 py-1.5 text-[11.5px] font-bold bg-[#111113] hover:bg-[#27272A] text-white rounded-lg transition-colors"
              >
                ＋ 수업 배포
              </Link>
              <div className="md:hidden">
                <AdminLogoutButton iconOnly variant="light" />
              </div>
            </div>
          </div>

          {/* Clean Single Sub-bar (only when current section has sub-pages) */}
          {activeSubBar && (
            <div className="px-4 sm:px-6 py-2 border-t border-[#F1F1F4] bg-[#FAFAFB] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {activeSubBar.items.map((item) => {
                const isCurrent =
                  pathname === item.href ||
                  (item.href !== "/admin" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap transition-colors ${
                      isCurrent
                        ? "bg-[#111113] text-white"
                        : "bg-white text-[#52525B] border border-[#E4E4E7] hover:border-[#111113] hover:text-[#111113]"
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
        <div className="flex-1 min-w-0 bg-white md:bg-transparent">{children}</div>
      </div>

      {/* ── Mobile Bottom Admin Nav Bar ── */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#111113] text-white border-t border-white/15 grid print:hidden"
        style={{
          gridTemplateColumns: `repeat(${visibleNavItems.length}, minmax(0, 1fr))`,
        }}
        aria-label="모바일 관리자 메뉴"
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] font-bold transition-colors ${
                active ? "text-white bg-white/15" : "text-white/60 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={active ? 2.2 : 1.7} />
              <span className="truncate max-w-full px-0.5">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
