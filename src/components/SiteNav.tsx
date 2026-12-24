"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Bell,
  BookOpenCheck,
  ClipboardCheck,
  Home,
  LayoutDashboard,
  QrCode,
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

const navItems: Array<{ href: string; label: string; key: ActivePage }> = [
  { href: "/", label: "홈", key: "home" },
  { href: "/omr", label: "OMR · 단어", key: "omr" },
  { href: "/notice", label: "공지사항", key: "notice" },
  { href: "/resources", label: "자료실", key: "resources" },
  { href: "/lecture", label: "복습영상", key: "lecture" },
  { href: "/student", label: "마이페이지", key: "mypage" },
];

const mobileTabs = [
  { href: "/", label: "홈", icon: Home, match: (p: string) => p === "/" },
  { href: "/omr", label: "OMR", icon: ClipboardCheck, match: (p: string) => p.startsWith("/omr") },
  {
    href: "/vocab-check",
    label: "단어QR",
    icon: QrCode,
    match: (p: string) => p.startsWith("/vocab-check"),
  },
  {
    href: "/notice",
    label: "공지·자료",
    icon: Bell,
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
              : pathname.startsWith("/student")
                ? "mypage"
                : undefined);

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-[#111113] text-white print:hidden">
        <div className="jp-container min-h-[60px] py-2.5 md:py-0 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="wk-display text-[18px] sm:text-[20px] leading-[24px] font-bold tracking-[-0.5px] text-white whitespace-nowrap"
          >
            WOONGKEY ENGLISH
          </Link>

          {/* Desktop Editorial Nav */}
          <nav
            aria-label="주 메뉴"
            className="hidden md:flex items-center justify-center gap-6 lg:gap-7"
          >
            {navItems.map(({ href, label, key }) => {
              const isActive =
                resolvedActive === key || (key === "omr" && resolvedActive === "vocab");
              return (
                <Link
                  key={key}
                  href={href}
                  className={`relative text-[14px] leading-[18px] py-1 whitespace-nowrap transition-opacity ${
                    isActive
                      ? "text-white font-semibold after:scale-x-100"
                      : "text-white/75 hover:text-white font-normal after:scale-x-0 hover:after:scale-x-100"
                  } after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[1px] after:bg-white after:origin-left after:transition-transform after:duration-150`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right Auth-Aware CTA */}
          {me?.role === "student" && me.student ? (
            <Link
              href="/student"
              className="inline-flex items-center justify-center gap-1.5 h-[34px] px-3.5 bg-white hover:bg-[#E6E6E8] text-[#111113] text-[12.5px] font-bold whitespace-nowrap transition-colors shrink-0 rounded-sm"
            >
              <User className="w-3.5 h-3.5" strokeWidth={2} />
              <span>
                {me.student.class_name} · {me.student.name}
              </span>
            </Link>
          ) : me?.role === "teacher" || me?.role === "assistant" ? (
            <Link
              href="/admin"
              className="inline-flex items-center justify-center gap-1.5 h-[34px] px-3.5 bg-white hover:bg-[#E6E6E8] text-[#111113] text-[12.5px] font-bold whitespace-nowrap transition-colors shrink-0 rounded-sm"
            >
              <LayoutDashboard className="w-3.5 h-3.5" strokeWidth={2} />
              <span>{me.role === "assistant" ? "조교 콘솔" : "선생님 콘솔"}</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-1.5 h-[34px] px-4 bg-white hover:bg-[#E6E6E8] text-[#111113] text-[13px] font-semibold whitespace-nowrap transition-colors shrink-0 rounded-sm"
            >
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
              <span>학생 로그인</span>
            </Link>
          )}
        </div>
      </header>

      {/* Mobile Bottom 5-Tab Bar */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-[#E4E4E7] grid grid-cols-5 shadow-[0_-2px_10px_rgba(0,0,0,0.04)] print:hidden"
      >
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const isCurrent = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2 gap-0.5 text-[10.5px] transition-colors ${
                isCurrent
                  ? "text-[#111113] font-black"
                  : "text-[#71717A] hover:text-[#111113] font-medium"
              }`}
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={isCurrent ? 2.2 : 1.7} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
