"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

type ActivePage = "home" | "mypage" | "archive" | "notice" | "lecture" | "resources";

const navItems = [
  { href: "/", label: "전체", key: "home" },
  { href: "/notice", label: "공지사항", key: "notice" },
  { href: "/lecture", label: "강의", key: "lecture" },
  { href: "/resources", label: "자료실", key: "resources" },
  { href: "/archive", label: "아카이브", key: "archive" },
  { href: "/student", label: "마이페이지", key: "mypage" },
] as { href: string; label: string; key: ActivePage }[];

export function SiteNav({ active }: { active?: ActivePage }) {
  return (
    <header className="sticky top-0 z-40 w-full bg-[#111113] text-white print:hidden">
      <div className="jp-container min-h-[64px] py-3 md:py-0 flex flex-wrap md:flex-nowrap items-center justify-between gap-3">
        {/* Arimo Bold Wordmark (1:1 Juice AI) */}
        <Link
          href="/"
          className="wk-display text-[20px] leading-[24px] font-bold tracking-[-0.5px] text-white whitespace-nowrap"
        >
          WOONGKEY ENGLISH
        </Link>

        {/* Swiss Editorial Underlined Nav */}
        <nav
          aria-label="주 메뉴"
          className="order-3 md:order-2 w-full md:w-auto flex items-center justify-between md:justify-center gap-3 sm:gap-7 border-t border-[#2A2A2E] md:border-t-0 pt-2.5 md:pt-0 overflow-x-auto no-scrollbar"
        >
          {navItems.map(({ href, label, key }) => {
            const isActive = active === key;
            return (
              <Link
                key={key}
                href={href}
                className={`relative text-[13.5px] sm:text-[14px] leading-[18px] py-1 whitespace-nowrap transition-opacity ${
                  isActive
                    ? "text-white font-semibold after:scale-x-100"
                    : "text-white/80 hover:text-white font-normal after:scale-x-0 hover:after:scale-x-100"
                } after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[1px] after:bg-white after:origin-left after:transition-transform after:duration-150`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Sharp White Square Login/MyPage CTA (0px radius, 1:1 Juice AI) */}
        <Link
          href={active === "mypage" ? "/" : "/login"}
          className="order-2 md:order-3 inline-flex items-center justify-center gap-1.5 h-[36px] px-[17px] bg-white hover:bg-[#E6E6E8] text-[#111113] text-[13.5px] font-medium whitespace-nowrap transition-colors shrink-0"
        >
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>{active === "mypage" ? "포털 홈" : "학생 로그인"}</span>
        </Link>
      </div>
    </header>
  );
}
