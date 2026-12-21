"use client";

import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { Copy, Download } from "lucide-react";

const W = 500;
const FONT = "'Pretendard', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif";

const KAKAO_STUDENT_TEXT = `[WOONGKEY ENGLISH · 학습 포털 사용법 안내]

안녕하세요, 김웅기 선생님입니다!
수업 자료, 복습 영상, 시험/OMR 채점과 오답 정리를 한곳에서 확인하는 WOONGKEY ENGLISH 학습 포털 사용법을 안내합니다.

■ 포털 주소
▶ https://woongki-ipsi.vercel.app

1. 학생 로그인 방법 (10초 완료)
• 접속 후 [학생 본인 휴대폰 번호 뒷 4자리]를 입력하면 바로 로그인됩니다.
  (예: 010-1234-5678 → 5678 입력)
• 최초 1회 닉네임 설정 후 바로 이용 가능!
  ※ 접속이 안 되거나 뒷자리가 겹치는 경우 선생님께 바로 말씀해 주세요.

2. 수업 중 실시간 웹 OMR (로그인 없이 제출)
▶ https://woongki-ipsi.vercel.app/omr
• 현장 미니모고·교재 OMR은 선생님이 띄우는 QR 스캔 → 반·이름 선택 → 답안 마킹 후 제출!
• 제출 즉시 점수와 다시 확인할 오답 문항 번호가 바로 표시됩니다.

3. 포털 주요 메뉴
• 강의: 결석·보강 및 복습 영상 시청
• 자료실: 반별 프린트·보충 PDF 다운로드
• 마이페이지: 내 성적 추이, 오답 노트, 단어 오답 복습

4. 꿀팁 — 홈 화면에 앱처럼 추가하기
• 아이폰(Safari): 공유(□↑) → [홈 화면에 추가]
• 갤럭시(Chrome): 메뉴(⋮) → [홈 화면에 추가]

상세 사용법 페이지: https://woongki-ipsi.vercel.app/guide`;

const KAKAO_PARENT_TEXT = `[입시는이쌤 영어 · 김웅기T] WOONGKEY ENGLISH 학습 포털 및 학부모 리포트 이용 안내

안녕하십니까, 학부모님. 입시는이쌤 고등부 영어 담당 김웅기입니다.
학생들의 수업 복습·자료 확인과 주간 학습 현황 공유를 위한 WOONGKEY ENGLISH 전용 학습 포털 이용 방법을 안내드립니다.

■ 학습 포털 주소
▶ https://woongki-ipsi.vercel.app
▶ 상세 안내 페이지: https://woongki-ipsi.vercel.app/guide

1. 학생 이용 방법
• 학생 본인 휴대폰 번호 [뒷 4자리]로 간편 로그인합니다.
• 반별 복습 영상(결석·보강용), 학습 자료실, 시험 성적 추이 및 오답 노트를 언제든 확인할 수 있습니다.
• 수업 현장 미니모고·교재 OMR은 QR 스캔 후 로그인 없이 즉시 채점·집계됩니다.

2. 학부모님 전용 모바일 리포트 (로그인 불필요)
• 매주 수업 후 발송드리는 클리닉 피드백 문자의 [전용 리포트 링크]를 누르시면 별도 로그인 없이 바로 확인하실 수 있습니다.
• 당월 누적 출석, 단어 테스트 점수 추이, 과제·클리닉 등급, 최근 모의고사 오답 문항 및 누적 피드백이 실시간 반영됩니다.

이용 중 궁금하신 점이나 접속 문의는 언제든 편하게 연락 주시기 바랍니다. 감사합니다.

입시는이쌤 영어 강사 김웅기 드림`;

function useDownload(filename: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);

  const download = async () => {
    if (!ref.current) return;
    setLoading(true);
    try {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(ref.current, {
        scale: 2.5,
        backgroundColor: "#ffffff",
        useCORS: true,
        allowTaint: true,
        logging: false,
      });
      const a = document.createElement("a");
      a.download = filename;
      a.href = canvas.toDataURL("image/png");
      a.click();
      toast.success("카톡방 공유용 PNG 이미지를 저장했습니다.");
    } catch {
      toast.error("이미지 저장에 실패했습니다. 스크린샷을 이용해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  return { ref, loading, download };
}

function SaveBtn({ loading, onClick, label }: { loading: boolean; onClick: () => void; label: string }) {
  return (
    <div className="mt-3 flex justify-center">
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="inline-flex items-center gap-2 px-4 py-2 bg-[#111113] text-white text-[12px] font-bold hover:opacity-85 disabled:opacity-50 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        {loading ? "PNG 생성 중..." : label}
      </button>
    </div>
  );
}

/* ─── 카드 1: 학생 포털 로그인 & 사용 흐름 ─────────────────── */
function StudentGuideCard() {
  const { ref, loading, download } = useDownload("WK_ENGLISH_학생포털_사용법.png");

  const steps = [
    {
      num: "01",
      title: "번호 뒷 4자리 로그인",
      desc: "woongki-ipsi.vercel.app 접속 후\n학생 본인 휴대폰 번호 뒷 4자리 입력\n(예: 010-1234-5678 → 5678)",
    },
    {
      num: "02",
      title: "현장 실시간 웹 OMR",
      desc: "미니모고·교재 OMR은 로그인 없이\nQR 스캔 → 반·이름 선택 → 답안 제출\n제출 즉시 점수·오답 번호 확인",
    },
    {
      num: "03",
      title: "복습 영상 · 자료실",
      desc: "결석·조퇴 시 [강의] 탭에서 영상 복습\n[자료실]에서 반별 프린트·PDF 다운로드",
    },
    {
      num: "04",
      title: "마이페이지 · 오답 복습",
      desc: "내 시험 점수·성적 추이 그래프 확인\n오답 노트·단어 오답만 모아 집중 복습",
    },
  ];

  return (
    <div className="flex flex-col items-center">
      <div
        ref={ref}
        style={{
          width: W,
          maxWidth: "100%",
          fontFamily: FONT,
          background: "#FFFFFF",
          border: "1.5px solid #111113",
          color: "#111113",
        }}
      >
        {/* Obsidian Header */}
        <div style={{ background: "#111113", color: "#FFFFFF", padding: "24px 26px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  background: "#FFFFFF",
                  color: "#111113",
                  fontSize: 11,
                  fontWeight: 900,
                  padding: "2px 7px",
                  letterSpacing: "0.06em",
                }}
              >
                WK
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em" }}>
                WOONGKEY ENGLISH
              </span>
            </div>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.65)", fontWeight: 600 }}>
              STUDENT GUIDE
            </span>
          </div>
          <h3 style={{ margin: 0, fontSize: 23, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.25 }}>
            학습 포털 10초 사용법
          </h3>
          <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "rgba(255,255,255,0.75)" }}>
            입시는이쌤 고등부 영어 김웅기T · woongki-ipsi.vercel.app
          </p>
        </div>

        {/* Highlight Login Strip */}
        <div
          style={{
            background: "#F4F5F7",
            borderBottom: "1px solid #111113",
            padding: "13px 26px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 800, color: "#111113" }}>
            학생 로그인 비밀번호
          </span>
          <span
            style={{
              background: "#111113",
              color: "#FFFFFF",
              fontSize: 12,
              fontWeight: 800,
              padding: "4px 10px",
            }}
          >
            학생 휴대폰 번호 뒷 4자리
          </span>
        </div>

        {/* 2x2 Hairline Steps */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
          {steps.map((s, i) => (
            <div
              key={s.num}
              style={{
                padding: "18px 20px",
                borderRight: i % 2 === 0 ? "1px solid #E4E4E7" : "none",
                borderBottom: i < 2 ? "1px solid #E4E4E7" : "none",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  fontSize: 10.5,
                  fontWeight: 900,
                  letterSpacing: "0.08em",
                  color: "#71717A",
                  marginBottom: 6,
                }}
              >
                STEP {s.num}
              </span>
              <p style={{ margin: "0 0 7px", fontSize: 14.5, fontWeight: 900, color: "#111113" }}>
                {s.title}
              </p>
              <p
                style={{
                  margin: 0,
                  fontSize: 11.5,
                  lineHeight: 1.55,
                  color: "#52525B",
                  whiteSpace: "pre-line",
                }}
              >
                {s.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Footer Tip */}
        <div
          style={{
            borderTop: "1px solid #111113",
            background: "#FAFAFB",
            padding: "14px 26px",
            fontSize: 11.5,
            color: "#3F3F46",
            lineHeight: 1.55,
          }}
        >
          <strong style={{ color: "#111113" }}>홈 화면에 추가 TIP</strong> · 아이폰(Safari) 공유(□↑) → 홈 화면에 추가 / 갤럭시 메뉴(⋮) → 홈 화면에 추가
        </div>
      </div>

      <SaveBtn loading={loading} onClick={download} label="학생용 안내 카드 PNG 저장" />
    </div>
  );
}

/* ─── 카드 2: 학부모 비로그인 모바일 리포트 안내 ─────────────── */
function ParentGuideCard() {
  const { ref, loading, download } = useDownload("WK_ENGLISH_학부모리포트_안내.png");

  const items = [
    ["01", "로그인 없이 원클릭 확인", "매주 발송되는 카톡 피드백의 전용 링크만 누르면 바로 열립니다."],
    ["02", "누적 출석 · 단어 점수 추이", "당월 누적 출석 횟수와 최근 회차별 단어 점수(90점 기준) 변화를 그래프로 확인합니다."],
    ["03", "회차 비교 맞춤 클리닉 피드백", "이전 회차 대비 연속 통과·등급 상승·보완점을 반영한 담당 강사 피드백을 제공합니다."],
    ["04", "실전 미니모고 OMR 오답 확인", "수업 중 응시한 모의고사 점수·정답률과 집중 복습할 오답 문항 유형까지 확인합니다."],
  ];

  return (
    <div className="flex flex-col items-center">
      <div
        ref={ref}
        style={{
          width: W,
          maxWidth: "100%",
          fontFamily: FONT,
          background: "#FFFFFF",
          border: "1.5px solid #111113",
          color: "#111113",
        }}
      >
        <div style={{ background: "#111113", color: "#FFFFFF", padding: "24px 26px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <span style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: "0.14em" }}>
              WOONGKEY ENGLISH · PARENT REPORT
            </span>
            <span
              style={{
                background: "rgba(134,239,172,0.18)",
                color: "#86EFAC",
                fontSize: 10.5,
                fontWeight: 800,
                padding: "3px 8px",
              }}
            >
              NO-LOGIN
            </span>
          </div>
          <h3 style={{ margin: 0, fontSize: 22, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.25 }}>
            학부모 전용 모바일 리포트 안내
          </h3>
          <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "rgba(255,255,255,0.75)" }}>
            별도 회원가입·로그인 없이 매주 학습 흐름을 한눈에 확인하세요
          </p>
        </div>

        <div style={{ padding: "8px 26px" }}>
          {items.map(([num, title, desc], idx) => (
            <div
              key={num}
              style={{
                display: "flex",
                gap: 14,
                padding: "14px 0",
                borderBottom: idx < items.length - 1 ? "1px solid #E4E4E7" : "none",
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 900,
                  color: "#111113",
                  minWidth: 24,
                  paddingTop: 2,
                }}
              >
                {num}
              </span>
              <div>
                <p style={{ margin: "0 0 3px", fontSize: 14, fontWeight: 900, color: "#111113" }}>
                  {title}
                </p>
                <p style={{ margin: 0, fontSize: 12, color: "#52525B", lineHeight: 1.5 }}>
                  {desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            borderTop: "1px solid #111113",
            background: "#FAFAFB",
            padding: "13px 26px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 11.5,
          }}
        >
          <span style={{ fontWeight: 800, color: "#111113" }}>입시는이쌤 고등부 영어 김웅기T</span>
          <span style={{ color: "#71717A", fontWeight: 600 }}>woongki-ipsi.vercel.app</span>
        </div>
      </div>

      <SaveBtn loading={loading} onClick={download} label="학부모용 안내 카드 PNG 저장" />
    </div>
  );
}

export function GuideCard() {
  const copyText = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} 문구를 복사했습니다!`);
  };

  return (
    <div className="space-y-12">
      {/* 카톡방 배포용 텍스트 1클릭 복사 */}
      <section className="space-y-4">
        <div className="pb-2 border-b border-[#111113] flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-black tracking-tight">
            카톡방 배포용 공지 문구 (1클릭 복사)
          </h2>
          <span className="text-[11.5px] font-bold text-[#71717A]">
            복사 후 단톡방·개별 카톡에 바로 붙여넣기
          </span>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="border border-[#E4E4E7] bg-[#FAFAFB] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-black text-[#111113]">① 학생 단톡방 공지용</span>
                <button
                  type="button"
                  onClick={() => copyText(KAKAO_STUDENT_TEXT, "학생 단톡방 공지")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#111113] text-white text-[11px] font-bold hover:opacity-85 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> 복사
                </button>
              </div>
              <pre className="text-[11.5px] leading-relaxed text-[#3F3F46] whitespace-pre-wrap font-sans bg-white border border-[#E4E4E7] p-3 max-h-[260px] overflow-y-auto">
                {KAKAO_STUDENT_TEXT}
              </pre>
            </div>
          </div>

          <div className="border border-[#E4E4E7] bg-[#FAFAFB] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-black text-[#111113]">② 학부모님 안내용</span>
                <button
                  type="button"
                  onClick={() => copyText(KAKAO_PARENT_TEXT, "학부모님 안내")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#111113] text-white text-[11px] font-bold hover:opacity-85 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> 복사
                </button>
              </div>
              <pre className="text-[11.5px] leading-relaxed text-[#3F3F46] whitespace-pre-wrap font-sans bg-white border border-[#E4E4E7] p-3 max-h-[260px] overflow-y-auto">
                {KAKAO_PARENT_TEXT}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* 카톡방 공유용 카드 이미지 */}
      <section className="space-y-6">
        <div className="pb-2 border-b border-[#111113] flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-black tracking-tight">
            카톡방 이미지 공유용 안내 카드 (PNG 저장)
          </h2>
          <span className="text-[11.5px] font-bold text-[#71717A]">
            아래 버튼으로 고화질 PNG 저장
          </span>
        </div>

        <div className="grid gap-10">
          <StudentGuideCard />
          <ParentGuideCard />
        </div>
      </section>
    </div>
  );
}
