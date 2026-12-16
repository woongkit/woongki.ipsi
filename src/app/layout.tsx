import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "react-hot-toast";
import { PWARegister } from "@/components/PWARegister";
import { StudentActivityTracker } from "@/components/StudentActivityTracker";

export const metadata: Metadata = {
  title: "WK ENGLISH — 입시는이쌤 김웅기T 고등부 영어 학습 포털",
  description: "WK ENGLISH · 입시는이쌤 김웅기T 영어 학습 관리 및 실시간 성적 분석 플랫폼",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "WK ENGLISH",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Arimo:wght@400;700&family=Noto+Serif+KR:wght@200;300;400&display=swap"
          rel="stylesheet"
        />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" />
        <link
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css"
          rel="stylesheet"
        />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="theme-color" content="#111113" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="WK ENGLISH" />
      </head>
      <body style={{ fontFamily: "'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif" }}>
        <PWARegister />
        <StudentActivityTracker />
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
