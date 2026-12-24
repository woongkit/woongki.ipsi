"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  BookOpenCheck,
  CheckSquare,
  ClipboardCheck,
  FolderOpen,
  LayoutDashboard,
  User,
} from "lucide-react";

type ActivePage =
  | "home"
  | "mypage"
  | "omr"
  | "vocab"
  | "archive"
  | "notice"
  | "lecture"
  | "resources";

interface AuthMeResponse {
  role: "student" | "teacher" | "assistant" | null;
  displayName: string | null;
  student: {
    id: string;
    name: string;
    nickname: string | null;
    class_name: string;
  } | null;
}

const navItems: Array<{
  href: string;
  label: string;
  keys: ActivePage[];
}> = [
  { href: "/", label: "할 일", keys: ["home"] },
  { href: "/omr", label: "OMR · 단어", keys: ["omr", "vocab"] },
  { href: "/notice", label: "수업 자료", keys: ["notice", "lecture", "resources", "archive"] },
  { href: "/student", label: "내 성적", keys: ["mypage"] },
];

const mobileTabs = [
  {
    href: "/",
    label: "할 일",
    icon: CheckSquare,
    match: (p: string) => p === "/",
  },
  {
    href: "/omr",
    label: "OMR·단어",
    icon: ClipboardCheck,
    match: (p: string) => p.startsWith("/omr") || p.startsWith("/vocab-check"),
  },
  {
    href: "/notice",
    label: "수업자료",
    icon: FolderOpen,
    match: (p: string) =>
      p.startsWith("/notice") || p.startsWith("/resources") || p.startsWith("/lecture"),
  },
  {
    href: "/student",
    label: "내 성적",
    icon: BookOpenCheck,
    match: (p: string) =>
      p.startsWith("/student") ||
      p.startsWith("/vocab-wrongs") ||
      p.startsWith("/wrong-notes"),
  },
];

export function SiteNav({ active }: { active?: ActivePage }) {
  const pathname = usePathname() || "/";
  const [me, setMe] = useState<AuthMeResponse | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (mounted && data) setMe(data as AuthMeResponse);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      mounted = false;
    };
  }, [pathname]);

  const resolvedActive: ActivePage | undefined =
    active ||
    (pathname === "/"
      ? "home"
      : pathname.startsWith("/omr") || pathname.startsWith("/vocab-check")
        ? "omr"
        : pathname.startsWith("/notice")
          ? "notice"
          : pathname.startsWith("/resources")
            ? "resources"
            : pathname.startsWith("/lecture")
              ? "lecture"
              : pathname.startsWith("/student") ||
                  pathname.startsWith("/vocab-wrongs") ||
                  pathname.startsWith("/wrong-notes")
                ? "mypage"
                : undefined);

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#E4E4E7] text-[#111113] print:hidden">
        <div className="jp-container min-h-[60px] py-2.5 md:py-0 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 whitespace-nowrap"
          >
            <span className="w-7 h-7 rounded-lg bg-[#111113] text-white text-[12px] font-black inline-flex items-center justify-center">
              W
            </span>
            <span className="wk-display text-[17px] sm:text-[18px] leading-none font-black tracking-[-0.03em] text-[#111113]">
              WOONGKEY
            </span>
          </Link>

          {/* Desktop Clean 4-Tab Nav */}
          <nav
            aria-label="주 메뉴"
            className="hidden md:flex items-center justify-center gap-1"
          >
            {navItems.map(({ href, label, keys }) => {
              const isActive = Boolean(resolvedActive && keys.includes(resolvedActive));
              return (
                <Link
                  key={href}
                  href={href}
                  className={`px-3.5 py-2 rounded-xl text-[14px] whitespace-nowrap transition-colors ${
                    isActive
                      ? "bg-[#111113] text-white font-bold"
                      : "text-[#52525B] hover:text-[#111113] hover:bg-[#F4F4F5] font-semibold"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right Auth-Aware Pill */}
          {me?.role === "student" && me.student ? (
            <Link
              href="/student"
              className="inline-flex items-center justify-center gap-1.5 h-[36px] px-3.5 bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#111113] text-[12.5px] font-bold whitespace-nowrap transition-colors shrink-0 rounded-xl"
            >
              <User className="w-3.5 h-3.5 text-indigo-600" strokeWidth={2.2} />
              <span>
                {me.student.class_name} · {me.student.name}
              </span>
            </Link>
          ) : me?.role === "teacher" || me?.role === "assistant" ? (
            <Link
              href="/admin"
              className="inline-flex items-center justify-center gap-1.5 h-[36px] px-3.5 bg-[#111113] hover:bg-[#27272A] text-white text-[12.5px] font-bold whitespace-nowrap transition-colors shrink-0 rounded-xl"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2} />
              <span>{me.role === "assistant" ? "조교 콘솔" : "선생님 콘솔"}</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-1.5 h-[36px] px-4 bg-[#111113] hover:bg-[#27272A] text-white text-[13px] font-bold whitespace-nowrap transition-colors shrink-0 rounded-xl"
            >
              <span>학생 로그인</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
            </Link>
          )}
        </div>
      </header>

      {/* Mobile Bottom 4-Tab Bar */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-[#E4E4E7] grid grid-cols-4 shadow-[0_-2px_10px_rgba(0,0,0,0.04)] print:hidden"
      >
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const isCurrent = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2.5 gap-1 text-[11px] transition-colors ${
                isCurrent
                  ? "text-indigo-600 font-black"
                  : "text-[#71717A] hover:text-[#111113] font-semibold"
              }`}
            >
              <Icon className="w-[19px] h-[19px]" strokeWidth={isCurrent ? 2.3 : 1.75} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
