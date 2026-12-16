"use client";

import { useRef, useState } from "react";
import { Download } from "lucide-react";

/* ─── 공통 ─────────────────────────────────────────────────── */
const W = 500;
const font = "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";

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
    } catch {
      alert("저장 실패. 브라우저 스크린샷을 이용해주세요.");
    } finally {
      setLoading(false);
    }
  };
  return { ref, loading, download };
}

function SectionHeader({ badge, title, desc }: { badge: string; title: string; desc: string }) {
  return (
    <div style={{ background: "linear-gradient(135deg,#0f172a,#1e293b)", padding: "24px 28px 20px", textAlign: "center" as const }}>
      <p style={{ color: "rgba(255,255,255,.35)", fontSize: 10, letterSpacing: "0.2em", margin: "0 0 5px", fontWeight: 700 }}>{badge}</p>
      <h2 style={{ color: "#fff", fontSize: 22, fontWeight: 900, margin: 0 }}>{title}</h2>
      <p style={{ color: "rgba(255,255,255,.5)", fontSize: 12, margin: "5px 0 0" }}>{desc}</p>
    </div>
  );
}

function CardFooter() {
  return (
    <div style={{ background: "#0f172a", textAlign: "center" as const, padding: "8px 0" }}>
      <p style={{ color: "rgba(255,255,255,.25)", fontSize: 10, margin: 0 }}>WK ENGLISH · 입시는이쌤 김웅기T</p>
    </div>
  );
}

function SaveBtn({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <div style={{ textAlign: "center" as const, marginTop: 12 }}>
      <button
        onClick={onClick}
        disabled={loading}
        style={{
          display: "inline-flex", alignItems: "center", gap: 8,
          background: "#1e293b", color: "#fff",
          border: "none", borderRadius: 12, padding: "10px 24px",
          fontSize: 13, fontWeight: 700, cursor: loading ? "not-allowed" : "pointer",
          opacity: loading ? 0.6 : 1,
        }}
      >
        <Download size={15} />
        {loading ? "생성 중..." : "PNG 저장하기"}
      </button>
      <p style={{ margin: "6px 0 0", fontSize: 11, color: "#94a3b8" }}>카톡방에 바로 공유할 수 있어요</p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════ */
/* 카드 1 — 전체 사용 흐름                                       */
/* ═══════════════════════════════════════════════════════════ */
function Card1() {
  const { ref, loading, download } = useDownload("WK-ENGLISH-가이드-흐름.png");

  const steps = [
    { num: "01", emoji: "🔑", title: "로그인", color: "#3b82f6", bg: "#eff6ff", border: "#bfdbfe",
      items: ["사이트에 접속해요", "선생님께 받은 학번 코드를 입력해요", "닉네임 & 프로필 사진을 설정해요"] },
    { num: "02", emoji: "📝", title: "시험 응시", color: "#a855f7", bg: "#faf5ff", border: "#e9d5ff",
      items: ["선생님이 나눠준 시험지로 시험을 봐요", "QR코드 스캔 또는 링크 클릭", "답안 입력 후 제출해요"] },
    { num: "03", emoji: "🏆", title: "결과 확인", color: "#f97316", bg: "#fff7ed", border: "#fed7aa",
      items: ["마이페이지에서 내 점수·등수 확인", "문항별 정오 & 해설 확인", "성적 추이 그래프도 볼 수 있어요"] },
    { num: "04", emoji: "📚", title: "오답 복습", color: "#22c55e", bg: "#f0fdf4", border: "#bbf7d0",
      items: ["마이페이지 → 오답 노트 클릭", "틀린 문제를 다시 풀어봐요", "단어 오답도 따로 확인 가능해요"] },
  ];

  return (
    <div>
      <div ref={ref} style={{ width: W, fontFamily: font, borderRadius: 20, overflow: "hidden", boxShadow: "0 8px 32px rgba(0,0,0,.14)" }}>
        <SectionHeader badge="STUDENT GUIDE 01" title="사용 방법 한눈에 보기" desc="처음 사용하는 학생들을 위한 4단계 안내" />
        <div style={{ background: "#f8fafc", padding: "18px 18px 6px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {steps.map((s) => (
            <div key={s.num} style={{ background: s.bg, border: `1px solid ${s.border}`, borderRadius: 14, padding: "12px 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 9 }}>
                <div style={{ background: s.color, width: 28, height: 28, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 10, fontWeight: 900 }}>{s.num}</div>
                <span style={{ fontSize: 14 }}>{s.emoji}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#1e293b" }}>{s.title}</span>
              </div>
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {s.items.map((it, i) => (
                  <li key={i} style={{ display: "flex", gap: 5, fontSize: 11, color: "#475569", marginBottom: i < s.items.length - 1 ? 4 : 0 }}>
                    <span style={{ color: "#94a3b8", fontWeight: 700 }}>{i + 1}.</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div style={{ background: "#f8fafc", padding: "10px 18px 18px" }}>
          <div style={{ background: "#fff", border: "1px dashed #e2e8f0", borderRadius: 12, padding: "12px 16px" }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: "#64748b", margin: "0 0 7px" }}>💡 꼭 기억하세요</p>
            <p style={{ margin: "0 0 3px", fontSize: 11, color: "#64748b" }}>• 답안 제출 후에는 수정이 불가해요 — 꼼꼼히 확인 후 제출!</p>
            <p style={{ margin: "0 0 3px", fontSize: 11, color: "#64748b" }}>• 닉네임은 마이페이지에서 언제든 변경 가능해요</p>
            <p style={{ margin: 0, fontSize: 11, color: "#64748b" }}>• 시험 전 QR코드를 미리 스캔해두면 편리해요</p>
          </div>
        </div>
        <CardFooter />
      </div>
      <SaveBtn loading={loading} onClick={download} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════ */
/* 카드 2 — 시험 응시 화면 예시                                  */
/* ═══════════════════════════════════════════════════════════ */
function Card2() {
  const { ref, loading, download } = useDownload("WK-ENGLISH-가이드-시험응시.png");

  const questions = [
    { num: 1, text: "빈칸에 들어갈 알맞은 것은?\n\nShe _____ to school every day.", opts: ["goes", "go", "going", "gone"], chosen: 0 },
    { num: 2, text: "단어의 뜻으로 알맞은 것은?\n\n\"diligent\"", opts: ["부지런한", "게으른", "친절한", "화난"], chosen: 1 },
    { num: 3, text: "어법상 옳은 문장은?", opts: ["I have went there before.", "She don't like coffee.", "He has lived here for 10 years.", "They was happy yesterday."], chosen: 2 },
  ];

  const optColors = ["#3b82f6", "#a855f7", "#f97316", "#22c55e"];

  return (
    <div>
      <div ref={ref} style={{ width: W, fontFamily: font, borderRadius: 20, overflow: "hidden", boxShadow: "0 8px 32px rgba(0,0,0,.14)" }}>
        <SectionHeader badge="STUDENT GUIDE 02" title="시험 응시 화면 예시" desc="QR코드 스캔 후 이런 화면에서 답안을 입력해요" />

        <div style={{ background: "#f8fafc", padding: "16px 18px 10px" }}>
          {/* 시험 상단 정보 */}
          <div style={{ background: "#1e293b", borderRadius: 14, padding: "12px 16px", marginBottom: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <p style={{ margin: 0, color: "rgba(255,255,255,.4)", fontSize: 10 }}>3월 영어 시험</p>
              <p style={{ margin: "2px 0 0", color: "#fff", fontSize: 14, fontWeight: 700 }}>홍길동 학생</p>
            </div>
            <div style={{ textAlign: "right" as const }}>
              <p style={{ margin: 0, color: "rgba(255,255,255,.4)", fontSize: 10 }}>남은 문항</p>
              <p style={{ margin: "2px 0 0", color: "#60a5fa", fontSize: 18, fontWeight: 900 }}>7</p>
            </div>
          </div>

          {/* 진행바 */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
              <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>진행률</span>
              <span style={{ fontSize: 11, color: "#64748b" }}>3 / 10</span>
            </div>
            <div style={{ background: "#e2e8f0", borderRadius: 999, height: 6, overflow: "hidden" }}>
              <div style={{ background: "linear-gradient(90deg,#6366f1,#a855f7)", width: "30%", height: "100%" }} />
            </div>
          </div>

          {/* 문항들 */}
          {questions.map((q) => (
            <div key={q.num} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "14px 16px", marginBottom: 10 }}>
              <p style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 600, color: "#1e293b", whiteSpace: "pre-line" as const }}>
                {q.num}번. {q.text}
              </p>
              <div style={{ display: "flex", flexDirection: "column" as const, gap: 5 }}>
                {q.opts.map((opt, i) => {
                  const selected = i === q.chosen;
                  const optBg = selected ? optColors[i] + "22" : "#f8fafc";
                  const optColor = selected ? optColors[i] : "#475569";
                  const optBorder = selected ? optColors[i] : "#e2e8f0";
                  return (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, background: optBg, border: `1px solid ${optBorder}`, borderRadius: 8, padding: "7px 10px" }}>
                      <span style={{ width: 18, height: 18, borderRadius: "50%", background: selected ? optColors[i] + "33" : "#e2e8f0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: optColor, flexShrink: 0 }}>{i + 1}</span>
                      <span style={{ fontSize: 11, color: optColor, fontWeight: selected ? 700 : 400 }}>{opt}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* 제출 버튼 */}
          <div style={{ background: "linear-gradient(135deg,#6366f1,#a855f7)", borderRadius: 14, padding: "14px", textAlign: "center" as const, marginBottom: 4 }}>
            <p style={{ margin: 0, color: "#fff", fontSize: 13, fontWeight: 900 }}>✅ 답안 최종 제출하기</p>
          </div>
        </div>

        <div style={{ background: "#fff", padding: "12px 18px 16px" }}>
          <div style={{ background: "#fefce8", border: "1px solid #fde68a", borderRadius: 12, padding: "10px 14px" }}>
            <p style={{ margin: "0 0 4px", fontSize: 11, color: "#92400e", fontWeight: 700 }}>⚠️ 제출 전 확인하세요</p>
            <p style={{ margin: 0, fontSize: 11, color: "#92400e" }}>제출 후에는 답안 변경이 불가합니다. 모든 문항을 꼼꼼히 확인한 후 제출 버튼을 누르세요.</p>
          </div>
        </div>
        <CardFooter />
      </div>
      <SaveBtn loading={loading} onClick={download} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════ */
/* 카드 3 — 결과 확인 & 마이페이지 예시                           */
/* ═══════════════════════════════════════════════════════════ */
function Card3() {
  const { ref, loading, download } = useDownload("WK-ENGLISH-가이드-결과확인.png");

  const resultItems = [
    { q: "1번. 빈칸에 들어갈 알맞은 것은?\nShe _____ to school every day.", opts: ["goes", "go", "going", "gone"], correct: 0, chosen: 0, ok: true },
    { q: "2번. 단어의 뜻으로 알맞은 것은?\n\"diligent\"", opts: ["부지런한", "게으른", "친절한", "화난"], correct: 0, chosen: 1, ok: false, exp: "diligent = 부지런한, 근면한 (= hardworking)" },
  ];

  const bars = [
    { label: "1월", pct: 72, rank: "5위" },
    { label: "2월", pct: 78, rank: "4위" },
    { label: "3월", pct: 85, rank: "3위" },
    { label: "4월", pct: 91, rank: "1위" },
  ];
  const BAR_MAX = 64;

  return (
    <div>
      <div ref={ref} style={{ width: W, fontFamily: font, borderRadius: 20, overflow: "hidden", boxShadow: "0 8px 32px rgba(0,0,0,.14)" }}>
        <SectionHeader badge="STUDENT GUIDE 03" title="결과 확인 & 마이페이지" desc="제출 후 선생님이 공개하면 이렇게 확인해요" />

        <div style={{ background: "#f8fafc", padding: "16px 18px 10px" }}>

          {/* 점수 카드 */}
          <div style={{ background: "linear-gradient(135deg,#1e293b,#334155)", borderRadius: 16, padding: "18px 20px", marginBottom: 14 }}>
            <p style={{ margin: "0 0 12px", color: "rgba(255,255,255,.4)", fontSize: 11 }}>3월 영어 시험 · 홍길동</p>
            <div style={{ display: "flex", justifyContent: "center", gap: 36, alignItems: "center", marginBottom: 14 }}>
              <div style={{ textAlign: "center" as const }}>
                <p style={{ margin: 0, fontSize: 52, fontWeight: 900, lineHeight: 1, color: "#c084fc" }}>85</p>
                <p style={{ margin: "4px 0 0", color: "rgba(255,255,255,.3)", fontSize: 12 }}>/ 100점</p>
              </div>
              <div style={{ borderLeft: "1px solid rgba(255,255,255,.1)", paddingLeft: 36, textAlign: "center" as const }}>
                <p style={{ margin: 0, fontSize: 34, fontWeight: 900, lineHeight: 1, color: "#c084fc" }}>B</p>
                <p style={{ margin: "4px 0 0", color: "rgba(255,255,255,.3)", fontSize: 12 }}>85%</p>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "center", gap: 32, marginBottom: 12 }}>
              <div style={{ textAlign: "center" as const }}><p style={{ margin: 0, fontSize: 20, fontWeight: 900, color: "#4ade80" }}>8</p><p style={{ margin: "2px 0 0", fontSize: 10, color: "rgba(255,255,255,.3)" }}>맞은 문제</p></div>
              <div style={{ textAlign: "center" as const }}><p style={{ margin: 0, fontSize: 20, fontWeight: 900, color: "#f87171" }}>2</p><p style={{ margin: "2px 0 0", fontSize: 10, color: "rgba(255,255,255,.3)" }}>틀린 문제</p></div>
              <div style={{ textAlign: "center" as const }}><p style={{ margin: 0, fontSize: 20, fontWeight: 900, color: "#facc15" }}>3</p><p style={{ margin: "2px 0 0", fontSize: 10, color: "rgba(255,255,255,.3)" }}>체크 문제</p></div>
            </div>
            <div style={{ textAlign: "center" as const }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "rgba(250,204,21,.1)", border: "1px solid rgba(250,204,21,.2)", borderRadius: 999, padding: "5px 16px" }}>
                <span style={{ fontSize: 12 }}>🏆</span>
                <span style={{ color: "#facc15", fontSize: 12, fontWeight: 700 }}>석차 3위</span>
              </span>
            </div>
          </div>

          {/* 문항별 결과 예시 */}
          <p style={{ margin: "0 0 8px", fontSize: 12, fontWeight: 700, color: "#1e293b" }}>문항별 결과 예시</p>
          {resultItems.map((item, ri) => (
            <div key={ri} style={{ background: item.ok ? "#f0fdf4" : "#fef2f2", border: `1px solid ${item.ok ? "#bbf7d0" : "#fecaca"}`, borderRadius: 14, padding: "12px 14px", marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#1e293b", whiteSpace: "pre-line" as const, flex: 1 }}>{item.q}</p>
                <span style={{ fontSize: 16, marginLeft: 8 }}>{item.ok ? "✅" : "❌"}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column" as const, gap: 4 }}>
                {item.opts.map((opt, i) => {
                  let bg = "#f8fafc", txtColor = "#94a3b8", bd = "#e2e8f0", fw: number = 400;
                  if (i === item.correct) { bg = "#dcfce7"; txtColor = "#16a34a"; bd = "#86efac"; fw = 700; }
                  else if (i === item.chosen && !item.ok) { bg = "#fee2e2"; txtColor = "#dc2626"; bd = "#fca5a5"; }
                  return (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 7, background: bg, border: `1px solid ${bd}`, borderRadius: 7, padding: "5px 9px" }}>
                      <span style={{ width: 16, height: 16, borderRadius: "50%", background: "rgba(0,0,0,.07)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, color: txtColor, flexShrink: 0 }}>{i + 1}</span>
                      <span style={{ fontSize: 11, color: txtColor, fontWeight: fw }}>{opt}{i === item.correct ? " ✓" : ""}</span>
                    </div>
                  );
                })}
              </div>
              {!item.ok && item.exp && (
                <div style={{ marginTop: 8, background: "#f5f3ff", border: "1px solid #ddd6fe", borderRadius: 8, padding: "7px 10px" }}>
                  <p style={{ margin: "0 0 2px", fontSize: 10, color: "#7c3aed", fontWeight: 700 }}>해설</p>
                  <p style={{ margin: 0, fontSize: 11, color: "#6d28d9" }}>{item.exp}</p>
                </div>
              )}
            </div>
          ))}

          {/* 성적 추이 */}
          <p style={{ margin: "12px 0 8px", fontSize: 12, fontWeight: 700, color: "#1e293b" }}>마이페이지 — 성적 추이</p>
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "14px 16px" }}>
            <div style={{ display: "flex", borderBottom: "1px solid #f1f5f9", paddingBottom: 10, marginBottom: 12 }}>
              <div style={{ flex: 1, textAlign: "center" as const, borderRight: "1px solid #f1f5f9" }}>
                <p style={{ margin: 0, fontSize: 10, color: "#94a3b8" }}>최고</p>
                <p style={{ margin: "3px 0 0", fontSize: 16, fontWeight: 900, color: "#a855f7" }}>91%</p>
              </div>
              <div style={{ flex: 1, textAlign: "center" as const, borderRight: "1px solid #f1f5f9" }}>
                <p style={{ margin: 0, fontSize: 10, color: "#94a3b8" }}>평균</p>
                <p style={{ margin: "3px 0 0", fontSize: 16, fontWeight: 900, color: "#64748b" }}>81%</p>
              </div>
              <div style={{ flex: 1, textAlign: "center" as const }}>
                <p style={{ margin: 0, fontSize: 10, color: "#94a3b8" }}>최고 등수</p>
                <p style={{ margin: "3px 0 0", fontSize: 16, fontWeight: 900, color: "#f59e0b" }}>1위</p>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: BAR_MAX + 44 }}>
              {bars.map((b, i) => {
                const h = Math.round((b.pct / 100) * BAR_MAX);
                const barBg = b.pct >= 90 ? "linear-gradient(to top,#10b981,#34d399)" : "linear-gradient(to top,#7c3aed,#ec4899)";
                return (
                  <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column" as const, alignItems: "center" }}>
                    <p style={{ margin: "0 0 3px", fontSize: 10, color: "#64748b", fontWeight: 600 }}>{b.pct}%</p>
                    <div style={{ width: "100%", height: h, background: barBg, borderRadius: "4px 4px 0 0" }} />
                    <p style={{ margin: "3px 0 0", fontSize: 10, color: "#94a3b8" }}>{b.label}</p>
                    <p style={{ margin: "1px 0 0", fontSize: 10, color: "#f59e0b", fontWeight: 700 }}>{b.rank}</p>
                  </div>
                );
              })}
            </div>
            <p style={{ margin: "6px 0 0", textAlign: "center" as const, fontSize: 11, color: "#16a34a", fontWeight: 700 }}>↑ 이전 시험 대비 6%p 향상</p>
          </div>
        </div>
        <CardFooter />
      </div>
      <SaveBtn loading={loading} onClick={download} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════ */
/* 메인 */
/* ═══════════════════════════════════════════════════════════ */
export function GuideCard() {
  return (
    <div className="flex flex-col gap-10 items-center w-full">
      {/* 목차 */}
      <div className="w-full max-w-[500px] bg-white rounded-2xl border border-gray-200 p-4">
        <p className="text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider">목차 (아래로 스크롤)</p>
        <div className="space-y-2">
          {[
            ["01", "사용 방법 한눈에 보기", "4단계 흐름 안내"],
            ["02", "시험 응시 화면 예시", "실제 시험 화면 미리보기"],
            ["03", "결과 확인 & 마이페이지", "점수 카드 · 오답 · 성적 추이"],
          ].map(([num, title, desc]) => (
            <div key={num} className="flex items-center gap-3">
              <span className="text-xs font-black text-gray-300 w-5">{num}</span>
              <div>
                <p className="text-sm font-bold text-gray-700 leading-none">{title}</p>
                <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Card1 />
      <Card2 />
      <Card3 />
    </div>
  );
}
