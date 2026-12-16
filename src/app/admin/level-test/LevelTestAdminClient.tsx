"use client";

import { Fragment, useEffect, useState, useRef, useMemo } from "react";
import QRCode from "qrcode";
import toast from "react-hot-toast";
import {
  QrCode,
  RefreshCw,
  Copy,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Trash2,
  Save,
  Download,
} from "lucide-react";
import {
  CIRCLED_NUMS,
  LEVEL_TEST_MCQS,
  getLevelTestTier,
  type LevelTestGrade,
  type LevelTestSubmission,
} from "@/lib/level-test";

const GRADE_FILTERS: Array<"전체" | LevelTestGrade> = ["전체", "고1", "고2", "고3"];

export function LevelTestAdminClient() {
  const [submissions, setSubmissions] = useState<LevelTestSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [gradeFilter, setGradeFilter] = useState<"전체" | LevelTestGrade>("전체");
  const [showQr, setShowQr] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { g18: string; s19_22: string; memo: string }>
  >({});

  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const [levelTestUrl, setLevelTestUrl] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setLevelTestUrl(`${window.location.origin}/level-test`);
    }
  }, []);

  useEffect(() => {
    if (!showQr || !levelTestUrl || !qrCanvasRef.current) return;
    QRCode.toCanvas(qrCanvasRef.current, levelTestUrl, {
      width: 196,
      margin: 2,
      color: { dark: "#111113", light: "#FFFFFF" },
    }).catch(() => {});
  }, [showQr, levelTestUrl]);

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/level-test", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "불러오기 실패");
      const list: LevelTestSubmission[] = data.submissions || [];
      setSubmissions(list);
      const nextDrafts: Record<string, { g18: string; s19_22: string; memo: string }> = {};
      for (const s of list) {
        nextDrafts[s.id] = {
          g18: String(s.grammar_written_score ?? 0),
          s19_22: String(s.syntax_written_score ?? 0),
          memo: s.memo || "",
        };
      }
      setDrafts(nextDrafts);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "목록 조회 중 오류");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const filtered = useMemo(() => {
    if (gradeFilter === "전체") return submissions;
    return submissions.filter((s) => s.grade === gradeFilter);
  }, [submissions, gradeFilter]);

  const stats = useMemo(() => {
    const count = filtered.length;
    if (count === 0) return { count: 0, avgMcq: 0, gradedCount: 0, avgTotal: 0 };
    const avgMcq = filtered.reduce((acc, s) => acc + Number(s.mcq_score || 0), 0) / count;
    const graded = filtered.filter((s) => s.written_graded);
    const avgTotal =
      graded.length > 0
        ? graded.reduce((acc, s) => acc + Number(s.total_score || 0), 0) / graded.length
        : 0;
    return {
      count,
      avgMcq: Number(avgMcq.toFixed(1)),
      gradedCount: graded.length,
      avgTotal: Number(avgTotal.toFixed(1)),
    };
  }, [filtered]);

  const handleSaveWritten = async (sub: LevelTestSubmission) => {
    const d = drafts[sub.id];
    if (!d) return;
    setSavingId(sub.id);
    try {
      const res = await fetch("/api/level-test", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: sub.id,
          grammar_written_score: Number(d.g18 || 0),
          syntax_written_score: Number(d.s19_22 || 0),
          memo: d.memo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "저장 실패");
      setSubmissions((prev) =>
        prev.map((item) => (item.id === sub.id ? data.submission : item))
      );
      toast.success(`${sub.student_name} 서술형 점수를 저장했습니다.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "저장 중 오류");
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (sub: LevelTestSubmission) => {
    if (!window.confirm(`${sub.school} ${sub.grade} ${sub.student_name} 제출 기록을 삭제할까요?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/level-test?id=${encodeURIComponent(sub.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("삭제 실패");
      setSubmissions((prev) => prev.filter((item) => item.id !== sub.id));
      toast.success("삭제했습니다.");
    } catch {
      toast.error("삭제 중 오류가 발생했습니다.");
    }
  };

  const handleCopyUrl = async () => {
    if (!levelTestUrl) return;
    await navigator.clipboard.writeText(levelTestUrl);
    toast.success("레벨테스트 QR 링크를 복사했습니다.");
  };

  const handleDownloadQrPng = () => {
    if (!qrCanvasRef.current) return;
    const url = qrCanvasRef.current.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "WK_레벨테스트_QR.png";
    a.click();
  };

  const mcqMap = useMemo(() => {
    const m = new Map<number, (typeof LEVEL_TEST_MCQS)[number]>();
    for (const q of LEVEL_TEST_MCQS) m.set(q.num, q);
    return m;
  }, []);

  return (
    <div className="px-5 sm:px-8 py-6 space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#111113]">
        <div>
          <p className="text-[11px] font-bold tracking-[0.08em] text-[#71717A] uppercase">
            NO-LOGIN QR LEVEL TEST
          </p>
          <h2 className="text-[20px] font-black text-[#111113] tracking-tight">
            레벨테스트 QR · 실시간 자동채점
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 border transition-colors ${
              showQr
                ? "bg-[#111113] text-white border-[#111113]"
                : "bg-white text-[#111113] border-[#D4D4D8] hover:border-[#111113]"
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            {showQr ? "QR 숨기기" : "QR 보기"}
          </button>
          <button
            type="button"
            onClick={fetchSubmissions}
            className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 bg-white text-[#111113] border border-[#D4D4D8] hover:border-[#111113]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            새로고침
          </button>
        </div>
      </div>

      {/* Live QR Panel */}
      {showQr && (
        <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 p-5 bg-[#FAFAFB] border border-[#E4E4E7]">
          <div className="flex flex-col items-center justify-center bg-white border border-[#111113] p-3">
            <canvas ref={qrCanvasRef} />
          </div>
          <div className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-[11px] font-black tracking-wider uppercase text-[#71717A]">
                학생 스캔용 무로그인 링크
              </p>
              <p className="text-[16px] font-black text-[#111113] mt-1 break-all">
                {levelTestUrl || "/level-test"}
              </p>
              <p className="text-[13px] text-[#52525B] mt-2 leading-relaxed">
                학번·로그인 없이 학생이 <strong>학교 · 학년 · 이름</strong>만 입력하고{" "}
                <strong>PART 1 객관식 01–17번(70점)</strong>을 제출하면 아래 표에 즉시 자동 채점됩니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-[#111113] text-white hover:opacity-85"
              >
                <Copy className="w-3.5 h-3.5" />
                링크 복사
              </button>
              <button
                type="button"
                onClick={handleDownloadQrPng}
                className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-white text-[#111113] border border-[#111113] hover:bg-[#F4F5F7]"
              >
                <Download className="w-3.5 h-3.5" />
                QR PNG 저장
              </button>
              <a
                href="/level-test"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-white text-[#52525B] border border-[#D4D4D8] hover:border-[#111113] hover:text-[#111113]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                학생 화면 미리보기
              </a>
            </div>
          </div>
        </div>
      )}

      {/* KPI Strip + Grade Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          {GRADE_FILTERS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`px-3.5 py-1.5 text-[12px] font-bold border transition-colors ${
                gradeFilter === g
                  ? "bg-[#111113] text-white border-[#111113]"
                  : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-5 text-[12px] tabular-nums">
          <span>
            응시 <strong className="text-[15px] font-black ml-1">{stats.count}명</strong>
          </span>
          <span className="text-[#D4D4D8]">|</span>
          <span>
            PART 1 평균 <strong className="text-[15px] font-black ml-1">{stats.avgMcq}</strong> / 70
          </span>
          <span className="text-[#D4D4D8]">|</span>
          <span>
            서술형 채점 <strong className="text-[15px] font-black ml-1">{stats.gradedCount}/{stats.count}</strong>
          </span>
          <span className="text-[#D4D4D8]">|</span>
          <span>
            최종 평균 <strong className="text-[15px] font-black ml-1">{stats.avgTotal}</strong> / 100
          </span>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="border-t-[1.5px] border-[#111113] overflow-x-auto">
        {loading ? (
          <div className="py-16 text-center text-[13px] text-[#71717A]">불러오는 중...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-[13px] text-[#71717A]">
            아직 제출된 레벨테스트가 없습니다. 위 QR 링크로 학생들이 제출하면 실시간 표시됩니다.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[12.5px] tabular-nums">
            <thead>
              <tr className="border-b border-[#111113] text-[11px] font-black text-[#52525B]">
                <th className="py-2.5 px-2">학생</th>
                <th className="py-2.5 px-2 text-center">Ⅰ.어휘(/25)</th>
                <th className="py-2.5 px-2 text-center">Ⅱ.어법객(/20)</th>
                <th className="py-2.5 px-2 text-center">Ⅲ.독해(/25)</th>
                <th className="py-2.5 px-2 text-center">PART1(/70)</th>
                <th className="py-2.5 px-2 text-center">18번(/5)</th>
                <th className="py-2.5 px-2 text-center">19–22(/25)</th>
                <th className="py-2.5 px-2 text-center">총점(/100)</th>
                <th className="py-2.5 px-2">판정</th>
                <th className="py-2.5 px-2 text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {filtered.map((sub) => {
                const draft = drafts[sub.id] || {
                  g18: String(sub.grammar_written_score ?? 0),
                  s19_22: String(sub.syntax_written_score ?? 0),
                  memo: sub.memo || "",
                };
                const tier = getLevelTestTier(
                  sub.grade,
                  Number(sub.total_score || 0),
                  sub.written_graded
                );
                const isExpanded = expandedId === sub.id;
                const wrongList = (sub.question_results || []).filter((r) => !r.isCorrect);

                return (
                  <Fragment key={sub.id}>
                    <tr className="hover:bg-[#FAFAFB]">
                      <td className="py-3 px-2">
                        <div className="font-black text-[#111113]">
                          {sub.student_name}{" "}
                          <span className="font-bold text-[11px] text-[#71717A]">
                            {sub.school} · {sub.grade}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-[#A1A1AA]">
                          {new Date(sub.submitted_at).toLocaleString("ko-KR", {
                            month: "numeric",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-center font-bold">{sub.vocab_score}</td>
                      <td className="py-3 px-2 text-center font-bold">{sub.grammar_mcq_score}</td>
                      <td className="py-3 px-2 text-center font-bold">{sub.reading_score}</td>
                      <td className="py-3 px-2 text-center font-black text-[#111113]">
                        {sub.mcq_score}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={5}
                          step={0.5}
                          value={draft.g18}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, g18: e.target.value },
                            }))
                          }
                          className="w-14 text-center border border-[#D4D4D8] py-1 px-1 font-bold focus:outline-none focus:border-[#111113]"
                        />
                      </td>
                      <td className="py-3 px-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={25}
                          step={0.5}
                          value={draft.s19_22}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, s19_22: e.target.value },
                            }))
                          }
                          className="w-14 text-center border border-[#D4D4D8] py-1 px-1 font-bold focus:outline-none focus:border-[#111113]"
                        />
                      </td>
                      <td className="py-3 px-2 text-center text-[15px] font-black text-[#111113]">
                        {sub.total_score}
                      </td>
                      <td className="py-3 px-2">
                        <span
                          className={`inline-block text-[11px] font-bold px-2 py-0.5 border ${
                            tier.tone === "top"
                              ? "bg-[#111113] text-white border-[#111113]"
                              : tier.tone === "good"
                              ? "bg-[#F4F4F5] text-[#111113] border-[#111113]"
                              : tier.tone === "alert"
                              ? "bg-white text-[#DC2626] border-[#DC2626]"
                              : "bg-white text-[#71717A] border-[#D4D4D8]"
                          }`}
                        >
                          {tier.label}
                        </span>
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={savingId === sub.id}
                            onClick={() => handleSaveWritten(sub)}
                            title="서술형 저장"
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 bg-[#111113] text-white hover:opacity-85 disabled:opacity-40"
                          >
                            <Save className="w-3 h-3" />
                            저장
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : sub.id)}
                            title="오답 상세"
                            className="p-1.5 border border-[#D4D4D8] hover:border-[#111113]"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(sub)}
                            title="삭제"
                            className="p-1.5 border border-[#E4E4E7] text-[#A1A1AA] hover:text-[#DC2626] hover:border-[#DC2626]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr key={`${sub.id}-detail`} className="bg-[#FAFAFB]">
                        <td colSpan={10} className="p-4 border-b border-[#D4D4D8]">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <p className="text-[11px] font-black text-[#111113] mb-2">
                                PART 1 오답 문항 ({wrongList.length}개 오답 / 17문항)
                              </p>
                              {wrongList.length === 0 ? (
                                <p className="text-[12px] text-[#52525B]">
                                  PART 1 객관식 전 문항 정답 (70/70점)
                                </p>
                              ) : (
                                <div className="space-y-1">
                                  {wrongList.map((w) => {
                                    const meta = mcqMap.get(w.num);
                                    return (
                                      <div
                                        key={w.num}
                                        className="flex items-center gap-2 text-[12px] bg-white border border-[#E4E4E7] px-2.5 py-1.5"
                                      >
                                        <span className="font-black w-7">
                                          {String(w.num).padStart(2, "0")}번
                                        </span>
                                        <span className="text-[#DC2626] font-bold">
                                          학생 {w.studentAnswer ? CIRCLED_NUMS[w.studentAnswer] : "미기입"}
                                        </span>
                                        <span className="text-[#71717A]">→</span>
                                        <span className="text-[#111113] font-black">
                                          정답 {CIRCLED_NUMS[w.correctAnswer]}
                                        </span>
                                        <span className="text-[#71717A] text-[11px] truncate ml-auto">
                                          {meta?.topic}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div>
                              <p className="text-[11px] font-black text-[#111113] mb-2">
                                영역별 합산 · 상담 메모
                              </p>
                              <div className="grid grid-cols-4 gap-1.5 mb-3 text-center">
                                <div className="bg-white border border-[#E4E4E7] p-2">
                                  <div className="text-[10px] text-[#71717A]">Ⅰ.어휘</div>
                                  <div className="font-black">{sub.vocab_score}/25</div>
                                </div>
                                <div className="bg-white border border-[#E4E4E7] p-2">
                                  <div className="text-[10px] text-[#71717A]">Ⅱ.어법합</div>
                                  <div className="font-black">
                                    {Number(sub.grammar_mcq_score) + Number(draft.g18 || 0)}/25
                                  </div>
                                </div>
                                <div className="bg-white border border-[#E4E4E7] p-2">
                                  <div className="text-[10px] text-[#71717A]">Ⅲ.독해</div>
                                  <div className="font-black">{sub.reading_score}/25</div>
                                </div>
                                <div className="bg-white border border-[#E4E4E7] p-2">
                                  <div className="text-[10px] text-[#71717A]">Ⅳ.서술</div>
                                  <div className="font-black">{Number(draft.s19_22 || 0)}/25</div>
                                </div>
                              </div>
                              <textarea
                                rows={3}
                                value={draft.memo}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [sub.id]: { ...draft, memo: e.target.value },
                                  }))
                                }
                                placeholder="서술형 감점 포인트, 초기 상담 메모 입력 후 [저장] 클릭"
                                className="w-full border border-[#D4D4D8] bg-white p-2.5 text-[12px] focus:outline-none focus:border-[#111113]"
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
