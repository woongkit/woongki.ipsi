"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// 경로에 따른 직관적인 한글 타이틀 매핑
function getPageTitle(pathname: string): string {
  if (pathname === "/") return "메인 홈";
  if (pathname === "/student") return "마이페이지";
  if (pathname === "/login") return "로그인";
  if (pathname.startsWith("/notice")) return "공지사항";
  if (pathname.startsWith("/resources")) return "자료실";
  if (pathname.startsWith("/lecture")) return "강의 목록";
  if (pathname.startsWith("/archive")) return "시험 아카이브";
  if (pathname.startsWith("/exam/")) return "정규 시험 응시";
  if (pathname.startsWith("/homework/")) return "과제 제출";
  if (pathname.startsWith("/my-result/")) return "내 시험 결과";
  if (pathname.startsWith("/homework-result/")) return "과제 결과";
  if (pathname.startsWith("/wrong-notes/")) return "문제 오답노트";
  if (pathname.startsWith("/vocab-wrongs/")) return "단어 오답";
  if (pathname.startsWith("/vocab-notes/")) return "단어 암기장";
  return pathname;
}

export function StudentActivityTracker() {
  const pathname = usePathname();
  const lastTracked = useRef<{ path: string; time: number } | null>(null);

  useEffect(() => {
    // 관리자 페이지 및 API는 트래킹 제외
    if (!pathname || pathname.startsWith("/admin") || pathname.startsWith("/api")) {
      return;
    }

    const now = Date.now();
    // 동일 페이지 10초 이내 중복 트래킹 방지 (Throttle)
    if (
      lastTracked.current &&
      lastTracked.current.path === pathname &&
      now - lastTracked.current.time < 10000
    ) {
      return;
    }

    lastTracked.current = { path: pathname, time: now };

    const pageTitle = getPageTitle(pathname);

    // 비동기로 조용히 전송 (UI 블로킹 없음)
    try {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname, pageTitle }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // 무시
    }
  }, [pathname]);

  return null;
}
