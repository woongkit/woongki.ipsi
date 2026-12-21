import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { GuideCard } from "./GuideCard";

export const metadata: Metadata = {
  title: "WOONGKEY ENGLISH · 사이트 사용법 안내",
  description: "입시는이쌤 김웅기T 고등부 영어 학습 포털 — 학생 로그인, 실시간 OMR, 복습 영상·자료실, 학부모 모바일 리포트 이용 안내",
};

export default function GuidePage() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111113] selection:bg-[#111113] selection:text-white">
      {/* Top Minimal Obsidian Bar */}
      <header className="sticky top-0 z-30 w-full h-[64px] bg-[#111113] text-white flex items-center">
        <div className="max-w-3xl w-full mx-auto px-5 flex items-center justify-between gap-3">
          <Link href="/" className="text-[19px] font-bold tracking-[-0.5px]">
            WOONGKEY ENGLISH
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/omr"
              className="text-[12.5px] text-white/80 hover:text-white transition-colors"
            >
              실시간 OMR
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1 h-[34px] px-3.5 bg-white text-[#111113] text-[12.5px] font-bold hover:bg-[#E6E6E8] transition-colors"
            >
              <span>학생 로그인</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 py-10 sm:py-14 space-y-12">
        {/* Hero Title */}
        <section className="pb-8 border-b-2 border-[#111113]">
          <p className="text-[11px] font-bold tracking-[0.1em] uppercase text-[#71717A] mb-2">
            USER GUIDE · STUDENT &amp; PARENT
          </p>
          <h1 className="text-[28px] sm:text-[36px] font-black tracking-[-0.03em] leading-tight">
            WOONGKEY ENGLISH 학습 포털 사용법
          </h1>
          <p className="text-[14px] text-[#52525B] mt-3 leading-relaxed">
            입시는이쌤 고등부 영어 김웅기T 학생·학부모님 전용 학습 포털 이용 안내입니다.
            <br />
            로그인 방법부터 현장 OMR 제출, 복습 영상·자료실, 학부모 모바일 리포트까지 한눈에 확인하세요.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#111113] text-white text-[13px] font-bold hover:opacity-90"
            >
              <span>학생 포털 로그인하기</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/omr"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#111113] text-[#111113] text-[13px] font-bold hover:bg-[#F4F5F7]"
            >
              <span>무로그인 웹 OMR 바로가기</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>

        {/* Step-by-Step Text Guide */}
        <section className="space-y-6">
          <div className="pb-2 border-b border-[#111113] flex items-baseline justify-between">
            <h2 className="text-[17px] font-black tracking-tight">
              한눈에 보는 4단계 이용 안내
            </h2>
            <span className="text-[11.5px] font-bold text-[#71717A]">
              woongki-ipsi.vercel.app
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {/* Step 01 */}
            <div className="border border-[#E4E4E7] p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 bg-[#111113] text-white text-[11px] font-black">
                  STEP 01
                </span>
                <span className="text-[11px] font-bold text-[#71717A]">최초 10초</span>
              </div>
              <h3 className="text-[16px] font-black">학생 로그인 — 번호 뒷 4자리</h3>
              <ul className="text-[13px] text-[#3F3F46] space-y-1.5 leading-relaxed">
                <li>
                  • 사이트 접속 후 <strong>학생 본인 휴대폰 번호 뒷 4자리</strong>를 입력합니다.
                  <span className="block text-[12px] text-[#71717A]">
                    (예: 010-1234-5678 → <strong>5678</strong> 입력)
                  </span>
                </li>
                <li>• 처음 접속 시 사용할 닉네임만 설정하면 바로 시작됩니다.</li>
                <li>• 한 번 로그인하면 브라우저에 유지되어 매번 입력하지 않아도 됩니다.</li>
              </ul>
            </div>

            {/* Step 02 */}
            <div className="border border-[#E4E4E7] p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 bg-[#111113] text-white text-[11px] font-black">
                  STEP 02
                </span>
                <span className="text-[11px] font-bold text-[#166534]">로그인 불필요</span>
              </div>
              <h3 className="text-[16px] font-black">수업 현장 실시간 웹 OMR</h3>
              <ul className="text-[13px] text-[#3F3F46] space-y-1.5 leading-relaxed">
                <li>• 수업 중 미니모고·교재 OMR은 <strong>QR 스캔</strong> 또는 <code>/omr</code> 링크로 바로 접속합니다.</li>
                <li>• 시험·범위(DAY)·수강 반·이름을 선택하고 1~5번 답안을 마킹해 제출합니다.</li>
                <li>• 제출 즉시 맞힌 문항 수·점수·<strong>다시 볼 오답 번호</strong>가 화면에 표시됩니다.</li>
              </ul>
            </div>

            {/* Step 03 */}
            <div className="border border-[#E4E4E7] p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 bg-[#111113] text-white text-[11px] font-black">
                  STEP 03
                </span>
                <span className="text-[11px] font-bold text-[#71717A]">반별 맞춤</span>
              </div>
              <h3 className="text-[16px] font-black">복습 영상 · 자료실 · 오답 노트</h3>
              <ul className="text-[13px] text-[#3F3F46] space-y-1.5 leading-relaxed">
                <li>• <strong>강의</strong>: 결석·조퇴·복습용 반별 수업 영상을 언제든 다시 시청합니다.</li>
                <li>• <strong>자료실</strong>: 반별 프린트·보충 자료 PDF를 바로 다운로드합니다.</li>
                <li>• <strong>마이페이지</strong>: 시험 성적 추이, 오답 노트, 단어 오답을 모아 복습합니다.</li>
              </ul>
            </div>

            {/* Step 04 */}
            <div className="border border-[#E4E4E7] p-5 space-y-2.5 bg-[#FAFAFB]">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 bg-[#166534] text-white text-[11px] font-black">
                  PARENT
                </span>
                <span className="text-[11px] font-bold text-[#166534]">로그인 불필요</span>
              </div>
              <h3 className="text-[16px] font-black">학부모 전용 모바일 리포트</h3>
              <ul className="text-[13px] text-[#3F3F46] space-y-1.5 leading-relaxed">
                <li>• 매주 카톡으로 전달되는 <strong>학부모 전용 링크</strong>를 누르면 로그인 없이 바로 열립니다.</li>
                <li>• 당월 누적 출석, 단어 점수 추이, 과제·클리닉 등급, 최근 OMR 오답 문항을 한눈에 확인합니다.</li>
                <li>• 이전 회차와 비교한 담당 강사 누적 피드백이 자동 업데이트됩니다.</li>
              </ul>
            </div>
          </div>

          <div className="bg-[#FAFAFB] border-l-2 border-[#111113] px-4 py-3.5 text-[12.5px] text-[#3F3F46] space-y-1">
            <p className="font-black text-[#111113]">홈 화면에 추가해 두면 앱처럼 쓸 수 있어요</p>
            <p>
              • <strong>아이폰(Safari)</strong>: 하단 공유 버튼(□↑) → <strong>[홈 화면에 추가]</strong>
            </p>
            <p>
              • <strong>갤럭시(Chrome/삼성인터넷)</strong>: 우측 상단 메뉴(⋮) → <strong>[홈 화면에 추가]</strong>
            </p>
          </div>
        </section>

        {/* Shareable Cards + Copyable Kakao Notices */}
        <GuideCard />
      </main>
    </div>
  );
}
