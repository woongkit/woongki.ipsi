"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import toast from "react-hot-toast";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Grid3X3,
  List,
  QrCode,
  Radio,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { getLocalTodayIso, normalizeClassName } from "@/lib/classes";
import {
  CIRCLED_NUMS,
  OMR_CLASS_OPTIONS,
  OMR_EXAM_SETS,
  type OmrClassId,
  type OmrSubmissionRow,
} from "@/lib/omr-sets";
import { getStudentDateStatus, type OnboardingState } from "@/lib/wk-ops";

interface RosterStudent {
  id: string;
  name: string;
  class_name: string | null;
  onboarding?: OnboardingState | null;
  memo?: string | null;
}

const CLASS_FILTERS: Array<"전체" | OmrClassId> = ["전체", ...OMR_CLASS_OPTIONS];

type QuestionSortMode = "wrongRate" | "num";
type StudentViewMode = "list" | "matrix";
type StudentSortMode = "latest" | "wrongDesc" | "scoreDesc";

interface QuestionStat {
  num: number;
  points: number;
  type: string;
  source?: string;
  day?: string;
  section?: string;
  correctAnswer: number;
  rationale?: string;
  attemptedCount: number;
  wrongCount: number;
  correctCount: number;
  wrongRate: number;
  choiceCounts: [number, number, number, number, number, number]; // index 1..5, 0=unanswered
  wrongStudents: Array<{ name: string; className: string; picked: number | null }>;
}

export function OmrAdminClient() {
  const [selectedExamKey, setSelectedExamKey] = useState<string>(OMR_EXAM_SETS[0].key);
  const [submissions, setSubmissions] = useState<OmrSubmissionRow[]>([]);
  const [rosterStudents, setRosterStudents] = useState<RosterStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [classFilter, setClassFilter] = useState<"전체" | OmrClassId>("전체");
  const [dayFilter, setDayFilter] = useState<string>("전체");
  const [showQr, setShowQr] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const [qSort, setQSort] = useState<QuestionSortMode>("wrongRate");
  const [onlyAttemptedQ, setOnlyAttemptedQ] = useState(false);
  const [studentView, setStudentView] = useState<StudentViewMode>("list");
  const [studentSort, setStudentSort] = useState<StudentSortMode>("latest");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const [origin, setOrigin] = useState("");

  const activeExam = useMemo(
    () => OMR_EXAM_SETS.find((s) => s.key === selectedExamKey) || OMR_EXAM_SETS[0],
    [selectedExamKey]
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
      const sp = new URLSearchParams(window.location.search);
      const examParam = sp.get("exam");
      const dayParam = sp.get("day");
      const classParam = sp.get("class");
      if (examParam && OMR_EXAM_SETS.some((s) => s.key === examParam)) {
        setSelectedExamKey(examParam);
      }
      if (dayParam) {
        setDayFilter(dayParam);
      }
      if (classParam && OMR_CLASS_OPTIONS.includes(classParam as OmrClassId)) {
        setClassFilter(classParam as OmrClassId);
      }
    }
  }, []);

  const omrUrl = useMemo(() => {
    const base = origin || "";
    const params = new URLSearchParams({ exam: activeExam.key });
    if (activeExam.supportsDayFilter && dayFilter !== "전체") {
      params.set("day", dayFilter);
    }
    return `${base}/omr?${params.toString()}`;
  }, [origin, activeExam, dayFilter]);

  useEffect(() => {
    if (!showQr || !omrUrl || !qrCanvasRef.current) return;
    QRCode.toCanvas(qrCanvasRef.current, omrUrl, {
      width: 196,
      margin: 2,
      color: { dark: "#111113", light: "#FFFFFF" },
    }).catch(() => {});
  }, [showQr, omrUrl]);

  const fetchSubmissions = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch(
          `/api/omr?examKey=${encodeURIComponent(selectedExamKey)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "불러오기 실패");
        setSubmissions((data.submissions as OmrSubmissionRow[]) || []);
        if (Array.isArray(data.students)) {
          setRosterStudents(data.students as RosterStudent[]);
        }
      } catch (err: unknown) {
        if (!silent) {
          toast.error(err instanceof Error ? err.message : "조회 중 오류가 발생했습니다.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedExamKey]
  );

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      fetchSubmissions(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [autoRefresh, fetchSubmissions]);

  const handleExamChange = (key: string) => {
    setSelectedExamKey(key);
    setClassFilter("전체");
    setDayFilter("전체");
    setExpandedId(null);
  };

  // Filtered questions according to DAY filter
  const targetQuestions = useMemo(() => {
    if (!activeExam.supportsDayFilter || dayFilter === "전체") {
      return activeExam.questions;
    }
    return activeExam.questions.filter((q) => q.day === dayFilter);
  }, [activeExam, dayFilter]);

  const targetNumSet = useMemo(
    () => new Set(targetQuestions.map((q) => q.num)),
    [targetQuestions]
  );

  // Filtered submissions (class filter + if DAY filter active, keep submissions that include at least 1 question from that DAY)
  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (classFilter !== "전체" && s.class_name !== classFilter) return false;
      if (activeExam.supportsDayFilter && dayFilter !== "전체") {
        const hasAny = (s.question_results || []).some((r) => targetNumSet.has(r.num));
        if (!hasAny) return false;
      }
      return true;
    });
  }, [submissions, classFilter, activeExam, dayFilter, targetNumSet]);

  // Recompute scoped stats per submission when a DAY filter is applied
  const scopedSubmissions = useMemo(() => {
    return filteredSubmissions.map((sub) => {
      const results = (sub.question_results || []).filter((r) => targetNumSet.has(r.num));
      const total = results.length;
      const correct = results.filter((r) => r.isCorrect).length;
      const wrong = total - correct;
      const score = results.reduce((acc, r) => acc + (r.isCorrect ? r.points : 0), 0);
      const maxScore = results.reduce((acc, r) => acc + r.points, 0);
      const percentage = total > 0 ? Number(((correct / total) * 100).toFixed(1)) : 0;
      const wrongResults = results.filter((r) => !r.isCorrect);
      return {
        raw: sub,
        results,
        total,
        correct,
        wrong,
        score,
        maxScore,
        percentage,
        wrongResults,
      };
    });
  }, [filteredSubmissions, targetNumSet]);

  const sortedStudents = useMemo(() => {
    const arr = [...scopedSubmissions];
    if (studentSort === "wrongDesc") {
      arr.sort((a, b) => b.wrong - a.wrong || a.score - b.score);
    } else if (studentSort === "scoreDesc") {
      arr.sort((a, b) => b.percentage - a.percentage || b.score - a.score);
    } else {
      arr.sort((a, b) =>
        b.raw.submitted_at.localeCompare(a.raw.submitted_at)
      );
    }
    return arr;
  }, [scopedSubmissions, studentSort]);

  // Question-level wrong-rate aggregation
  const questionStats = useMemo<QuestionStat[]>(() => {
    const map = new Map<number, QuestionStat>();
    for (const q of targetQuestions) {
      map.set(q.num, {
        num: q.num,
        points: q.points,
        type: q.type,
        source: q.source,
        day: q.day,
        section: q.section,
        correctAnswer: q.answer,
        rationale: q.rationale,
        attemptedCount: 0,
        wrongCount: 0,
        correctCount: 0,
        wrongRate: 0,
        choiceCounts: [0, 0, 0, 0, 0, 0],
        wrongStudents: [],
      });
    }

    for (const item of scopedSubmissions) {
      for (const r of item.results) {
        const stat = map.get(r.num);
        if (!stat) continue;
        stat.attemptedCount += 1;
        const pickIdx =
          r.studentAnswer && r.studentAnswer >= 1 && r.studentAnswer <= 5
            ? r.studentAnswer
            : 0;
        stat.choiceCounts[pickIdx] += 1;
        if (r.isCorrect) {
          stat.correctCount += 1;
        } else {
          stat.wrongCount += 1;
          stat.wrongStudents.push({
            name: item.raw.student_name,
            className: item.raw.class_name,
            picked: r.studentAnswer,
          });
        }
      }
    }

    const list = Array.from(map.values()).map((st) => ({
      ...st,
      wrongRate:
        st.attemptedCount > 0
          ? Number(((st.wrongCount / st.attemptedCount) * 100).toFixed(1))
          : 0,
    }));

    return list;
  }, [targetQuestions, scopedSubmissions]);

  const displayedQuestionStats = useMemo(() => {
    let list = [...questionStats];
    if (onlyAttemptedQ) {
      list = list.filter((q) => q.wrongCount > 0);
    }
    if (qSort === "wrongRate") {
      list.sort(
        (a, b) =>
          b.wrongRate - a.wrongRate ||
          b.wrongCount - a.wrongCount ||
          a.num - b.num
      );
    } else {
      list.sort((a, b) => a.num - b.num);
    }
    return list;
  }, [questionStats, qSort, onlyAttemptedQ]);

  // Top 1 wrong question for KPI
  const topWrongQuestion = useMemo(() => {
    const withAttempts = questionStats.filter((q) => q.attemptedCount > 0 && q.wrongCount > 0);
    if (withAttempts.length === 0) return null;
    return [...withAttempts].sort(
      (a, b) => b.wrongRate - a.wrongRate || b.wrongCount - a.wrongCount || a.num - b.num
    )[0];
  }, [questionStats]);

  const kpi = useMemo(() => {
    const count = scopedSubmissions.length;
    if (count === 0) {
      return { count: 0, avgPct: 0, avgScore: 0, maxScore: targetQuestions.reduce((a, b) => a + b.points, 0) };
    }
    const avgPct =
      scopedSubmissions.reduce((acc, s) => acc + s.percentage, 0) / count;
    const avgScore =
      scopedSubmissions.reduce((acc, s) => acc + s.score, 0) / count;
    const maxScore = scopedSubmissions[0]?.maxScore || targetQuestions.reduce((a, b) => a + b.points, 0);
    return {
      count,
      avgPct: Number(avgPct.toFixed(1)),
      avgScore: Number(avgScore.toFixed(1)),
      maxScore,
    };
  }, [scopedSubmissions, targetQuestions]);

  // Compute enrolled expected roster vs missing non-submitters
  const rosterStatus = useMemo(() => {
    const todayIso = getLocalTodayIso();
    const targetClasses = new Set<string>(
      classFilter !== "전체" ? [classFilter] : activeExam.targetClasses
    );

    const activeRoster: Array<{ id: string; name: string; className: string }> = [];
    const preEnrollmentExcluded: Array<{
      id: string;
      name: string;
      className: string;
      firstDayLabel: string;
    }> = [];

    for (const stu of rosterStudents) {
      const cls = normalizeClassName(stu.class_name);
      if (!targetClasses.has(cls)) continue;
      const dateStatus = getStudentDateStatus(stu, todayIso);
      if (dateStatus.status === "before_start") {
        preEnrollmentExcluded.push({
          id: stu.id,
          name: stu.name,
          className: cls,
          firstDayLabel: dateStatus.firstDayLabel,
        });
      } else {
        activeRoster.push({ id: stu.id, name: stu.name, className: cls });
      }
    }

    const subKeySet = new Set(
      scopedSubmissions.map(
        (s) => `${normalizeClassName(s.raw.class_name)}::${s.raw.student_name.trim()}`
      )
    );
    const subNameSet = new Set(
      scopedSubmissions.map((s) => s.raw.student_name.trim())
    );

    const missingStudents: Array<{ id: string; name: string; className: string }> = [];
    let submittedRosterCount = 0;

    for (const stu of activeRoster) {
      const stuName = stu.name.trim();
      const hasDup =
        activeRoster.filter((o) => o.name.trim() === stuName).length > 1;
      const submitted =
        subKeySet.has(`${stu.className}::${stuName}`) ||
        (!hasDup && subNameSet.has(stuName));
      if (submitted) {
        submittedRosterCount += 1;
      } else {
        missingStudents.push(stu);
      }
    }

    return {
      totalExpected: activeRoster.length,
      submittedRosterCount,
      missingStudents,
      preEnrollmentExcluded,
    };
  }, [rosterStudents, classFilter, activeExam.targetClasses, scopedSubmissions]);

  const handleCopyMissingReminder = async () => {
    if (rosterStatus.missingStudents.length === 0) return;
    const scopeText =
      activeExam.supportsDayFilter && dayFilter !== "전체" ? ` (${dayFilter})` : "";
    const classPrefix = classFilter !== "전체" ? `[${classFilter}] ` : "";
    const names = rosterStatus.missingStudents
      .map((s) =>
        classFilter === "전체" && activeExam.targetClasses.length > 1
          ? `${s.name}(${s.className})`
          : s.name
      )
      .join(", ");
    const msg = [
      `${classPrefix}${activeExam.shortTitle}${scopeText} OMR 미제출 안내 (${rosterStatus.missingStudents.length}명)`,
      `미제출: ${names}`,
      ``,
      `수업 전까지 아래 링크에서 답안을 제출해 주세요!`,
      `▶ ${omrUrl}`,
    ].join("\n");
    await navigator.clipboard.writeText(msg);
    toast.success("미제출자 안내 문구를 복사했습니다.");
  };

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(omrUrl);
    toast.success("웹 OMR 링크를 복사했습니다.");
  };

  const handleDownloadQrPng = () => {
    if (!qrCanvasRef.current) return;
    const url = qrCanvasRef.current.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    const suffix = dayFilter !== "전체" ? `_${dayFilter.replace(/\s+/g, "")}` : "";
    a.download = `WK_OMR_${activeExam.key}${suffix}.png`;
    a.click();
  };

  const handleDelete = async (sub: OmrSubmissionRow) => {
    if (
      !window.confirm(
        `${sub.class_name} ${sub.student_name} (${sub.scope_label}) 제출 기록을 삭제할까요?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/omr?id=${encodeURIComponent(sub.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("삭제 실패");
      setSubmissions((prev) => prev.filter((item) => item.id !== sub.id));
      toast.success("제출 기록을 삭제했습니다.");
    } catch {
      toast.error("삭제 중 오류가 발생했습니다.");
    }
  };

  const questionMap = useMemo(() => {
    const m = new Map<number, (typeof activeExam.questions)[number]>();
    for (const q of activeExam.questions) m.set(q.num, q);
    return m;
  }, [activeExam]);

  return (
    <div className="px-5 sm:px-8 py-6 space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#111113]">
        <div>
          <p className="text-[11px] font-bold tracking-[0.08em] text-[#71717A] uppercase">
            REAL-TIME WEB OMR ANALYTICS
          </p>
          <h2 className="text-[20px] font-black text-[#111113] tracking-tight">
            실시간 웹 OMR · 문항별 오답률 TOP · 학생별 오답 집계
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 border transition-colors cursor-pointer ${
              autoRefresh
                ? "bg-[#EDF5F1] text-[#166534] border-[#86EFAC]"
                : "bg-white text-[#52525B] border-[#D4D4D8] hover:border-[#111113]"
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${autoRefresh ? "animate-pulse" : ""}`} />
            {autoRefresh ? "10초 자동갱신 ON" : "자동갱신 OFF"}
          </button>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 border transition-colors cursor-pointer ${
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
            onClick={() => fetchSubmissions()}
            className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 bg-white text-[#111113] border border-[#D4D4D8] hover:border-[#111113] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            새로고침
          </button>
        </div>
      </div>

      {/* Exam Set Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {OMR_EXAM_SETS.map((set) => {
          const active = set.key === activeExam.key;
          return (
            <button
              key={set.key}
              type="button"
              onClick={() => handleExamChange(set.key)}
              className={`text-left p-4 border transition-colors cursor-pointer ${
                active
                  ? "bg-[#111113] text-white border-[#111113]"
                  : "bg-white text-[#111113] border-[#E4E4E7] hover:border-[#111113]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-black tracking-tight">
                  {set.title}
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 tabular-nums ${
                    active ? "bg-white/15 text-white" : "bg-[#F4F4F5] text-[#52525B]"
                  }`}
                >
                  {set.questions.length}문항
                </span>
              </div>
              <p
                className={`text-[12px] mt-1 ${
                  active ? "text-white/75" : "text-[#71717A]"
                }`}
              >
                {set.subtitle}
              </p>
            </button>
          );
        })}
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
                학생 현장 스캔용 무로그인 OMR 링크
              </p>
              <p className="text-[15px] font-black text-[#111113] mt-1 break-all">
                {omrUrl}
              </p>
              <p className="text-[13px] text-[#52525B] mt-2 leading-relaxed">
                로그인 없이 <strong>반 · 이름</strong>만 입력하고 답안을 제출하면 아래{" "}
                <strong>문항별 오답률 TOP</strong>과 <strong>학생별 오답 목록</strong>에 즉시 집계됩니다.
                {activeExam.supportsDayFilter &&
                  " 아래 DAY 필터를 선택하면 해당 DAY 전용 QR 링크로 자동 전환됩니다."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-[#111113] text-white hover:opacity-85 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                링크 복사
              </button>
              <button
                type="button"
                onClick={handleDownloadQrPng}
                className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-white text-[#111113] border border-[#111113] hover:bg-[#F4F5F7] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                QR PNG 저장
              </button>
              <a
                href={omrUrl || "/omr"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-white text-[#52525B] border border-[#D4D4D8] hover:border-[#111113] hover:text-[#111113]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                학생 OMR 화면 열기
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Filters + KPI Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Class Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-black text-[#71717A] mr-1">반 필터</span>
            {CLASS_FILTERS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setClassFilter(c)}
                className={`px-3 py-1 text-[12px] font-bold border transition-colors cursor-pointer ${
                  classFilter === c
                    ? "bg-[#111113] text-white border-[#111113]"
                    : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {/* KPI Strip */}
          <div className="flex items-center gap-4 text-[12px] tabular-nums flex-wrap">
            <span>
              제출{" "}
              <strong className="text-[15px] font-black ml-1">
                {rosterStatus.totalExpected > 0
                  ? `${rosterStatus.submittedRosterCount} / ${rosterStatus.totalExpected}명`
                  : `${kpi.count}명`}
              </strong>
            </span>
            {rosterStatus.totalExpected > 0 && (
              <>
                <span className="text-[#D4D4D8]">|</span>
                {rosterStatus.missingStudents.length > 0 ? (
                  <span className="text-[#DC2626] font-bold">
                    미제출{" "}
                    <strong className="text-[15px] font-black ml-1">
                      {rosterStatus.missingStudents.length}명
                    </strong>
                  </span>
                ) : (
                  <span className="text-[#166534] font-black">전원 제출 완료!</span>
                )}
              </>
            )}
            <span className="text-[#D4D4D8]">|</span>
            <span>
              평균 정답률 <strong className="text-[15px] font-black ml-1">{kpi.avgPct}%</strong>
            </span>
            <span className="text-[#D4D4D8]">|</span>
            <span>
              평균 점수{" "}
              <strong className="text-[15px] font-black ml-1">
                {kpi.avgScore}
              </strong>{" "}
              / {kpi.maxScore}
            </span>
            {topWrongQuestion && (
              <>
                <span className="text-[#D4D4D8]">|</span>
                <span className="text-[#DC2626] font-bold">
                  최다 오답{" "}
                  <strong className="text-[14px] font-black ml-1">
                    {String(topWrongQuestion.num).padStart(2, "0")}번 ({topWrongQuestion.wrongRate}%)
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>

        {/* DAY Filter Bar (ANTIFREEZE! VOL. 1) */}
        {activeExam.supportsDayFilter && activeExam.dayOptions && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <span className="text-[11px] font-black text-[#71717A] mr-1">DAY 필터</span>
            <button
              type="button"
              onClick={() => setDayFilter("전체")}
              className={`px-3 py-1 text-[11.5px] font-bold border transition-colors cursor-pointer ${
                dayFilter === "전체"
                  ? "bg-[#111113] text-white border-[#111113]"
                  : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
              }`}
            >
              전체 (80)
            </button>
            {activeExam.dayOptions.map((day) => {
              const cnt = activeExam.questions.filter((q) => q.day === day).length;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setDayFilter(day)}
                  className={`px-3 py-1 text-[11.5px] font-bold border transition-colors tabular-nums cursor-pointer ${
                    dayFilter === day
                      ? "bg-[#111113] text-white border-[#111113]"
                      : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
                  }`}
                >
                  {day} ({cnt})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= NON-SUBMITTERS TRACKER CARD ================= */}
      {rosterStatus.totalExpected > 0 && (
        rosterStatus.missingStudents.length > 0 ? (
          <div className="p-4 bg-[#FCF2F1] border border-[#FECACA] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                <h3 className="text-[14px] font-black text-[#991B1B]">
                  과제 OMR 미제출자 ({rosterStatus.missingStudents.length}명 / 대상{" "}
                  {rosterStatus.totalExpected}명)
                </h3>
                {activeExam.supportsDayFilter && dayFilter === "전체" && (
                  <span className="text-[11px] font-bold text-[#B91C1C] bg-white/80 px-2 py-0.5 border border-[#FECACA]">
                    ※ 특정 DAY 미제출자만 보려면 위 DAY 필터를 선택하세요
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleCopyMissingReminder}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#991B1B] text-white text-[11.5px] font-bold hover:opacity-90 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                미제출자 안내 문구 복사
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {rosterStatus.missingStudents.map((stu) => (
                <span
                  key={stu.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#FECACA] text-[#991B1B] text-[12px] font-bold"
                >
                  {classFilter === "전체" && activeExam.targetClasses.length > 1 && (
                    <span className="text-[10.5px] font-black text-[#DC2626] bg-[#FCF2F1] px-1">
                      {stu.className}
                    </span>
                  )}
                  {stu.name}
                </span>
              ))}
            </div>

            {rosterStatus.preEnrollmentExcluded.length > 0 && (
              <p className="text-[11px] text-[#7F1D1D]/80">
                첫 등원 전 자동 제외 ({rosterStatus.preEnrollmentExcluded.length}명):{" "}
                {rosterStatus.preEnrollmentExcluded
                  .map((p) => `${p.name}(${p.firstDayLabel})`)
                  .join(", ")}
              </p>
            )}
          </div>
        ) : (
          <div className="px-4 py-3 bg-[#EDF5F1] border border-[#86EFAC] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#166534] text-[13px] font-black">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              대상 학생 {rosterStatus.totalExpected}명 전원 OMR 제출 완료!
            </div>
            {rosterStatus.preEnrollmentExcluded.length > 0 && (
              <span className="text-[11px] text-[#166534]/80 font-semibold">
                첫 등원 전 제외: {rosterStatus.preEnrollmentExcluded.map((p) => p.name).join(", ")}
              </span>
            )}
          </div>
        )
      )}

      {/* ================= SECTION 1: QUESTION WRONG-RATE TOP ================= */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
          <div>
            <h3 className="text-[15px] font-black text-[#111113]">
              1. 문항별 오답률 TOP 순위 &amp; 선지 선택 분포
            </h3>
            <p className="text-[11.5px] text-[#71717A]">
              오답률 높은 문항부터 현장 해설 우선순위를 바로 확인하세요.
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setQSort("wrongRate")}
              className={`px-2.5 py-1 text-[11.5px] font-bold border cursor-pointer ${
                qSort === "wrongRate"
                  ? "bg-[#111113] text-white border-[#111113]"
                  : "bg-white text-[#52525B] border-[#E4E4E7]"
              }`}
            >
              오답률 높은 순 (TOP)
            </button>
            <button
              type="button"
              onClick={() => setQSort("num")}
              className={`px-2.5 py-1 text-[11.5px] font-bold border cursor-pointer ${
                qSort === "num"
                  ? "bg-[#111113] text-white border-[#111113]"
                  : "bg-white text-[#52525B] border-[#E4E4E7]"
              }`}
            >
              문항 번호 순
            </button>
            {activeExam.questions.length > 20 && (
              <button
                type="button"
                onClick={() => setOnlyAttemptedQ((v) => !v)}
                className={`px-2.5 py-1 text-[11.5px] font-bold border cursor-pointer ${
                  onlyAttemptedQ
                    ? "bg-[#DC2626] text-white border-[#DC2626]"
                    : "bg-white text-[#52525B] border-[#E4E4E7]"
                }`}
              >
                오답 발생 문항만
              </button>
            )}
          </div>
        </div>

        {displayedQuestionStats.length === 0 ? (
          <div className="py-10 text-center text-[13px] text-[#71717A] border border-[#E4E4E7] bg-[#FAFAFB]">
            표시할 오답 문항이 없습니다.
          </div>
        ) : (
          <div className="divide-y divide-[#E4E4E7] border-b border-[#E4E4E7]">
            {displayedQuestionStats.map((q, idx) => {
              const isHigh = q.wrongRate >= 50;
              const isMid = q.wrongRate >= 25 && q.wrongRate < 50;
              // Find most picked wrong distractor
              let topTrapChoice = 0;
              let topTrapCount = 0;
              for (let c = 1; c <= 5; c++) {
                if (c !== q.correctAnswer && q.choiceCounts[c] > topTrapCount) {
                  topTrapCount = q.choiceCounts[c];
                  topTrapChoice = c;
                }
              }

              return (
                <div
                  key={q.num}
                  className="py-3.5 px-2 hover:bg-[#FAFAFB] transition-colors space-y-2"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_240px] gap-3 items-center">
                    {/* Col 1: Rank + Number + Meta */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      {qSort === "wrongRate" && q.wrongCount > 0 ? (
                        <span
                          className={`w-12 text-center text-[10.5px] font-black py-0.5 tabular-nums shrink-0 ${
                            idx === 0
                              ? "bg-[#DC2626] text-white"
                              : idx < 3
                              ? "bg-[#111113] text-white"
                              : "bg-[#F4F4F5] text-[#52525B]"
                          }`}
                        >
                          TOP {idx + 1}
                        </span>
                      ) : (
                        <span className="w-12 text-center text-[10.5px] font-bold py-0.5 bg-[#F4F4F5] text-[#71717A] tabular-nums shrink-0">
                          #{String(q.num).padStart(2, "0")}
                        </span>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[15px] font-black tabular-nums text-[#111113]">
                            {String(q.num).padStart(2, "0")}번
                          </span>
                          <span className="text-[12px] font-black text-[#111113]">
                            정답 {CIRCLED_NUMS[q.correctAnswer]}
                          </span>
                          {q.points >= 3 && (
                            <span className="text-[10px] font-black px-1.5 py-0.5 bg-[#111113] text-white">
                              3점
                            </span>
                          )}
                          {q.day && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#F4F4F5] text-[#52525B]">
                              {q.day} {q.section || ""}
                            </span>
                          )}
                        </div>
                        <p className="text-[11.5px] text-[#71717A] truncate">
                          {q.type}
                          {q.source ? ` · ${q.source}` : ""}
                        </p>
                      </div>
                    </div>

                    {/* Col 2: Wrong Rate Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[12px] tabular-nums">
                        <span
                          className={`font-black ${
                            isHigh
                              ? "text-[#DC2626]"
                              : isMid
                              ? "text-[#B45309]"
                              : "text-[#3F3F46]"
                          }`}
                        >
                          오답률 {q.wrongRate}%
                        </span>
                        <span className="text-[11.5px] text-[#71717A]">
                          오답 {q.wrongCount}명 / 응시 {q.attemptedCount}명
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-[#F4F4F5] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            isHigh
                              ? "bg-[#DC2626]"
                              : isMid
                              ? "bg-[#D97706]"
                              : "bg-[#111113]"
                          }`}
                          style={{ width: `${Math.min(100, q.wrongRate)}%` }}
                        />
                      </div>
                    </div>

                    {/* Col 3: Choice Distribution */}
                    <div className="flex items-center justify-start lg:justify-end gap-1.5 text-[11px] tabular-nums flex-wrap">
                      {[1, 2, 3, 4, 5].map((c) => {
                        const cnt = q.choiceCounts[c];
                        const isAns = c === q.correctAnswer;
                        const isTrap = c === topTrapChoice && topTrapCount > 0;
                        return (
                          <span
                            key={c}
                            className={`px-1.5 py-0.5 border ${
                              isAns
                                ? "bg-[#EDF5F1] text-[#166534] border-[#86EFAC] font-black"
                                : isTrap
                                ? "bg-[#FCF2F1] text-[#DC2626] border-[#FCA5A5] font-bold"
                                : "bg-white text-[#71717A] border-[#E4E4E7]"
                            }`}
                          >
                            {CIRCLED_NUMS[c]} {cnt}
                          </span>
                        );
                      })}
                      {q.choiceCounts[0] > 0 && (
                        <span className="px-1.5 py-0.5 border border-[#E4E4E7] bg-[#F4F4F5] text-[#71717A]">
                          무 {q.choiceCounts[0]}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Wrong Students List + Rationale */}
                  {(q.wrongStudents.length > 0 || q.rationale) && (
                    <div className="pl-0 lg:pl-[58px] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {q.wrongStudents.length > 0 && (
                          <>
                            <span className="text-[#71717A] font-bold">오답 학생:</span>
                            {q.wrongStudents.map((ws, wi) => (
                              <span
                                key={`${ws.name}-${wi}`}
                                className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-[#FCF2F1] text-[#B91C1C] font-bold border border-[#FECACA]"
                              >
                                {ws.name}
                                <span className="opacity-75 text-[10.5px]">
                                  ({ws.picked ? CIRCLED_NUMS[ws.picked] : "무"})
                                </span>
                              </span>
                            ))}
                          </>
                        )}
                      </div>
                      {q.rationale && (
                        <span className="text-[11px] text-[#71717A] truncate max-w-full">
                          핵심: {q.rationale}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ================= SECTION 2: STUDENT BREAKDOWN & MATRIX ================= */}
      <section className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
          <div>
            <h3 className="text-[15px] font-black text-[#111113]">
              2. 학생별 성적 · 오답 문항 한눈에 보기 ({sortedStudents.length}명)
            </h3>
            <p className="text-[11.5px] text-[#71717A]">
              학생별 오답 번호(학생답→정답)와 문항별 O/X 매트릭스를 바로 확인할 수 있습니다.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {studentView === "list" && (
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "latest", label: "최신순" },
                    { id: "wrongDesc", label: "오답 많은순" },
                    { id: "scoreDesc", label: "성적순" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStudentSort(s.id)}
                    className={`px-2.5 py-1 text-[11.5px] font-bold border cursor-pointer ${
                      studentSort === s.id
                        ? "bg-[#111113] text-white border-[#111113]"
                        : "bg-white text-[#52525B] border-[#E4E4E7]"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center border border-[#D4D4D8]">
              <button
                type="button"
                onClick={() => setStudentView("list")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-bold cursor-pointer ${
                  studentView === "list"
                    ? "bg-[#111113] text-white"
                    : "bg-white text-[#52525B]"
                }`}
              >
                <List className="w-3.5 h-3.5" />
                목록
              </button>
              <button
                type="button"
                onClick={() => setStudentView("matrix")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-bold cursor-pointer ${
                  studentView === "matrix"
                    ? "bg-[#111113] text-white"
                    : "bg-white text-[#52525B]"
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                O/X 매트릭스
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-14 text-center text-[13px] text-[#71717A]">
            불러오는 중...
          </div>
        ) : sortedStudents.length === 0 ? (
          <div className="py-14 text-center text-[13px] text-[#71717A] border border-[#E4E4E7] bg-[#FAFAFB]">
            아직 제출된 답안이 없습니다. 위 QR 코드를 학생들에게 공유하면 실시간으로 집계됩니다.
          </div>
        ) : studentView === "list" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12.5px] tabular-nums">
              <thead>
                <tr className="border-b border-[#111113] text-[11px] font-black text-[#52525B]">
                  <th className="py-2.5 px-2">학생</th>
                  <th className="py-2.5 px-2">범위</th>
                  <th className="py-2.5 px-2 text-center">정답</th>
                  <th className="py-2.5 px-2 text-center">점수</th>
                  <th className="py-2.5 px-2 text-center">정답률</th>
                  <th className="py-2.5 px-2">오답 문항 (학생→정답)</th>
                  <th className="py-2.5 px-2 text-right">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]">
                {sortedStudents.map((item) => {
                  const sub = item.raw;
                  const isExpanded = expandedId === sub.id;
                  return (
                    <Fragment key={sub.id}>
                      <tr className="hover:bg-[#FAFAFB]">
                        <td className="py-3 px-2 whitespace-nowrap">
                          <div className="font-black text-[#111113]">
                            {sub.student_name}{" "}
                            <span className="font-bold text-[11px] text-[#71717A]">
                              {sub.class_name}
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
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span className="text-[11px] font-bold px-2 py-0.5 bg-[#F4F4F5] text-[#3F3F46]">
                            {sub.scope_label}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-center font-bold whitespace-nowrap">
                          {item.correct} / {item.total}
                        </td>
                        <td className="py-3 px-2 text-center font-black whitespace-nowrap">
                          {item.score} / {item.maxScore}
                        </td>
                        <td className="py-3 px-2 text-center whitespace-nowrap">
                          <span
                            className={`inline-block font-black px-2 py-0.5 text-[11.5px] ${
                              item.percentage >= 85
                                ? "bg-[#EDF5F1] text-[#166534]"
                                : item.percentage >= 65
                                ? "bg-[#FBF5EC] text-[#92400E]"
                                : "bg-[#FCF2F1] text-[#DC2626]"
                            }`}
                          >
                            {item.percentage}%
                          </span>
                        </td>
                        <td className="py-3 px-2">
                          {item.wrongResults.length === 0 ? (
                            <span className="text-[11.5px] font-bold text-[#166534]">
                              전 문항 정답
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {item.wrongResults.map((w) => (
                                <span
                                  key={w.num}
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-[#FCF2F1] border border-[#FECACA] text-[#B91C1C] text-[11px] font-bold"
                                >
                                  <span>{String(w.num).padStart(2, "0")}번</span>
                                  <span className="opacity-80">
                                    {w.studentAnswer ? CIRCLED_NUMS[w.studentAnswer] : "무"}→
                                    {CIRCLED_NUMS[w.correctAnswer]}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : sub.id)}
                              title="문항별 상세 보기"
                              className="p-1.5 border border-[#D4D4D8] hover:border-[#111113] cursor-pointer"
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
                              title="제출 삭제"
                              className="p-1.5 border border-[#E4E4E7] text-[#A1A1AA] hover:text-[#DC2626] hover:border-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#FAFAFB]">
                          <td colSpan={7} className="p-4 border-b border-[#D4D4D8]">
                            <p className="text-[11.5px] font-black text-[#111113] mb-2">
                              {sub.student_name} 오답 문항 상세 ({item.wrongResults.length}개 오답)
                            </p>
                            {item.wrongResults.length === 0 ? (
                              <p className="text-[12px] text-[#166534] font-semibold">
                                오답이 없습니다.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                                {item.wrongResults.map((w) => {
                                  const meta = questionMap.get(w.num);
                                  return (
                                    <div
                                      key={w.num}
                                      className="bg-white border border-[#E4E4E7] px-3 py-2 space-y-0.5"
                                    >
                                      <div className="flex items-center gap-2 text-[12px]">
                                        <span className="font-black">
                                          {String(w.num).padStart(2, "0")}번
                                        </span>
                                        <span className="text-[#DC2626] font-bold">
                                          학생 {w.studentAnswer ? CIRCLED_NUMS[w.studentAnswer] : "미기입"}
                                        </span>
                                        <span className="text-[#71717A]">→</span>
                                        <span className="text-[#111113] font-black">
                                          정답 {CIRCLED_NUMS[w.correctAnswer]}
                                        </span>
                                        <span className="text-[11px] text-[#71717A] ml-auto truncate">
                                          {meta?.type}
                                          {meta?.source ? ` · ${meta.source}` : ""}
                                        </span>
                                      </div>
                                      {meta?.rationale && (
                                        <p className="text-[11px] text-[#52525B]">
                                          {meta.rationale}
                                        </p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* O/X Matrix View */
          <div className="overflow-x-auto border border-[#E4E4E7]">
            <table className="w-full text-center border-collapse text-[11.5px] tabular-nums">
              <thead>
                <tr className="bg-[#FAFAFB] border-b border-[#111113] text-[#52525B]">
                  <th className="py-2 px-3 text-left sticky left-0 bg-[#FAFAFB] z-10 border-r border-[#E4E4E7] min-w-[110px]">
                    학생
                  </th>
                  <th className="py-2 px-2 border-r border-[#E4E4E7] min-w-[58px]">
                    정답률
                  </th>
                  {targetQuestions.map((q) => (
                    <th
                      key={q.num}
                      className="py-2 px-1.5 font-black min-w-[36px] border-r border-[#F4F4F5]"
                      title={`${q.num}번 (${q.type}) 정답 ${CIRCLED_NUMS[q.answer]}`}
                    >
                      <div>{String(q.num).padStart(2, "0")}</div>
                      <div className="text-[10px] font-bold text-[#71717A]">
                        {CIRCLED_NUMS[q.answer]}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]">
                {sortedStudents.map((item) => {
                  const resMap = new Map(item.results.map((r) => [r.num, r]));
                  return (
                    <tr key={item.raw.id} className="hover:bg-[#FAFAFB]">
                      <td className="py-2 px-3 text-left font-black text-[#111113] sticky left-0 bg-white z-10 border-r border-[#E4E4E7] whitespace-nowrap">
                        {item.raw.student_name}{" "}
                        <span className="text-[10px] font-bold text-[#71717A]">
                          {item.raw.class_name}
                        </span>
                      </td>
                      <td className="py-2 px-2 font-black border-r border-[#E4E4E7]">
                        {item.percentage}%
                      </td>
                      {targetQuestions.map((q) => {
                        const r = resMap.get(q.num);
                        if (!r) {
                          return (
                            <td
                              key={q.num}
                              className="py-2 px-1 text-[#D4D4D8] border-r border-[#F4F4F5]"
                            >
                              -
                            </td>
                          );
                        }
                        if (r.isCorrect) {
                          return (
                            <td
                              key={q.num}
                              className="py-2 px-1 bg-[#EDF5F1]/60 text-[#166534] font-bold border-r border-[#F4F4F5]"
                            >
                              ○
                            </td>
                          );
                        }
                        return (
                          <td
                            key={q.num}
                            className="py-2 px-1 bg-[#FCF2F1] text-[#DC2626] font-black border-r border-[#F4F4F5]"
                          >
                            {r.studentAnswer ? CIRCLED_NUMS[r.studentAnswer] : "무"}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#FAFAFB] border-t border-[#111113] font-black text-[11px]">
                  <td className="py-2 px-3 text-left sticky left-0 bg-[#FAFAFB] z-10 border-r border-[#E4E4E7]">
                    문항별 오답률
                  </td>
                  <td className="py-2 px-2 border-r border-[#E4E4E7]">
                    {kpi.avgPct}%
                  </td>
                  {targetQuestions.map((q) => {
                    const st = questionStats.find((s) => s.num === q.num);
                    const rate = st?.wrongRate ?? 0;
                    return (
                      <td
                        key={q.num}
                        className={`py-2 px-1 border-r border-[#F4F4F5] ${
                          rate >= 50
                            ? "text-[#DC2626]"
                            : rate >= 25
                            ? "text-[#B45309]"
                            : "text-[#52525B]"
                        }`}
                      >
                        {st && st.attemptedCount > 0 ? `${Math.round(rate)}%` : "-"}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
