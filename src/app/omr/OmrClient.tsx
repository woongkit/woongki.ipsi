"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { CIRCLED_NUMS, OMR_CLASS_OPTIONS, type OmrClassId } from "@/lib/omr-sets";

export interface PublicOmrQuestion {
  num: number;
  points: number;
  type: string;
  source?: string;
  unit?: string;
  day?: string;
  section?: string;
}

export interface PublicOmrExamSet {
  key: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  targetClasses: OmrClassId[];
  defaultClass: OmrClassId;
  supportsDayFilter: boolean;
  dayOptions?: string[];
  questions: PublicOmrQuestion[];
}

interface DetailedQuestionResult {
  num: number;
  studentAnswer: number | null;
  correctAnswer: number;
  isCorrect: boolean;
  points: number;
  type: string;
  source?: string;
  unit?: string;
  day?: string;
  rationale?: string;
}

interface SubmitReceipt {
  id: string;
  submittedAt: string;
  examTitle: string;
  scopeLabel: string;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  score: number;
  maxScore: number;
  percentage: number;
  wrongNumbers: number[];
  questionResults?: DetailedQuestionResult[];
}

export function OmrClient({
  examSets,
  initialExamKey,
  initialDay,
  initialClass,
}: {
  examSets: PublicOmrExamSet[];
  initialExamKey?: string;
  initialDay?: string;
  initialClass?: string;
}) {
  const defaultSet =
    examSets.find((s) => s.key === initialExamKey) || examSets[0];

  const validInitialClass = OMR_CLASS_OPTIONS.includes(initialClass as OmrClassId)
    ? (initialClass as OmrClassId)
    : defaultSet.defaultClass;

  const validInitialDays =
    defaultSet.supportsDayFilter &&
    initialDay &&
    defaultSet.dayOptions?.includes(initialDay)
      ? [initialDay]
      : [];

  const [step, setStep] = useState<"info" | "omr" | "done">("info");
  const [selectedExamKey, setSelectedExamKey] = useState<string>(defaultSet.key);
  const [selectedDays, setSelectedDays] = useState<string[]>(validInitialDays);
  const [className, setClassName] = useState<OmrClassId>(validInitialClass);
  const [studentName, setStudentName] = useState("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmitReceipt | null>(null);
  const [reviewFilter, setReviewFilter] = useState<"all" | "wrong">("all");
  const [showRationale, setShowRationale] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function hydrateStudentProfile() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (mounted && res.ok) {
          const data = await res.json();
          if (data?.role === "student" && data?.student?.name) {
            setStudentName((prev) => prev || data.student.name);
            const cls = data.student.class_name as OmrClassId;
            if (!initialClass && OMR_CLASS_OPTIONS.includes(cls)) {
              setClassName(cls);
            }
            return;
          }
        }
      } catch {
        // fallback to localStorage
      }
      if (!mounted || typeof window === "undefined") return;
      try {
        const saved = window.localStorage.getItem("wk_student_profile_v1");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.name) setStudentName((prev) => prev || String(parsed.name));
          if (!initialClass && OMR_CLASS_OPTIONS.includes(parsed?.className)) {
            setClassName(parsed.className as OmrClassId);
          }
        }
      } catch {
        // ignore
      }
    }
    hydrateStudentProfile();
    return () => {
      mounted = false;
    };
  }, [initialClass]);

  const activeExam = useMemo(
    () => examSets.find((s) => s.key === selectedExamKey) || examSets[0],
    [examSets, selectedExamKey]
  );

  const activeQuestions = useMemo(() => {
    if (!activeExam.supportsDayFilter || selectedDays.length === 0) {
      return activeExam.questions;
    }
    const set = new Set(selectedDays);
    return activeExam.questions.filter((q) => q.day && set.has(q.day));
  }, [activeExam, selectedDays]);

  const groupedSections = useMemo(() => {
    if (!activeExam.supportsDayFilter) {
      return [
        {
          key: "all",
          title: activeExam.shortTitle,
          meta: `01–${String(activeQuestions.length).padStart(2, "0")}번 · ${activeQuestions.reduce((a, b) => a + b.points, 0)}점 만점`,
          items: activeQuestions,
        },
      ];
    }
    const groups: Array<{
      key: string;
      title: string;
      meta: string;
      items: PublicOmrQuestion[];
    }> = [];
    const map = new Map<string, PublicOmrQuestion[]>();
    for (const q of activeQuestions) {
      const k = q.day || "기타";
      const arr = map.get(k) || [];
      arr.push(q);
      map.set(k, arr);
    }
    for (const [day, items] of map) {
      const unit = items[0]?.unit ? `${items[0].unit} · ` : "";
      const firstNum = items[0]?.num ?? 1;
      const lastNum = items[items.length - 1]?.num ?? firstNum;
      groups.push({
        key: day,
        title: `${unit}${day}`,
        meta: `${String(firstNum).padStart(2, "0")}–${String(lastNum).padStart(2, "0")}번 (${items.length}문항)`,
        items,
      });
    }
    return groups;
  }, [activeExam, activeQuestions]);

  const answeredCount = useMemo(
    () => activeQuestions.filter((q) => Boolean(answers[String(q.num)])).length,
    [activeQuestions, answers]
  );

  const progress =
    activeQuestions.length > 0
      ? Math.round((answeredCount / activeQuestions.length) * 100)
      : 0;

  const scopeLabel = useMemo(() => {
    if (!activeExam.supportsDayFilter || selectedDays.length === 0) return "전체";
    if (selectedDays.length === (activeExam.dayOptions?.length || 0)) return "전체";
    return (activeExam.dayOptions || [])
      .filter((d) => selectedDays.includes(d))
      .join(" · ");
  }, [activeExam, selectedDays]);

  const handleSelectExam = (key: string) => {
    const next = examSets.find((s) => s.key === key);
    if (!next) return;
    setSelectedExamKey(key);
    setClassName(next.defaultClass);
    setSelectedDays([]);
    setAnswers({});
  };

  const handleToggleDay = (day: string) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) {
      toast.error("이름을 입력해 주세요.");
      return;
    }
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          "wk_student_profile_v1",
          JSON.stringify({ name: studentName.trim(), className })
        );
      } catch {
        // ignore
      }
    }
    setStep("omr");
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePick = (qNum: number, choice: number) => {
    setAnswers((prev) => ({ ...prev, [String(qNum)]: choice }));
  };

  const handleSubmit = async () => {
    const unanswered = activeQuestions
      .filter((q) => !answers[String(q.num)])
      .map((q) => q.num);

    if (unanswered.length > 0) {
      const preview =
        unanswered.length > 8
          ? `${unanswered.slice(0, 8).join(", ")} 외 ${unanswered.length - 8}문항`
          : `${unanswered.join(", ")}번`;
      const ok = window.confirm(
        `아직 답을 고르지 않은 문항이 ${unanswered.length}개 있습니다 (${preview}).\n그래도 제출할까요?`
      );
      if (!ok) return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/omr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examKey: activeExam.key,
          className,
          studentName: studentName.trim(),
          scopeDays: activeExam.supportsDayFilter ? selectedDays : undefined,
          answers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "제출에 실패했습니다.");
      }
      setReceipt(data as SubmitReceipt);
      setReviewFilter("all");
      setStep("done");
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "제출 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setAnswers({});
    setReceipt(null);
    setStep("info");
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasVariedPoints = activeQuestions.some((q) => q.points !== 1);

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111113] selection:bg-[#111113] selection:text-white">
      {/* Top Swiss Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#111113]">
        <div className="max-w-lg mx-auto px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center justify-center bg-[#111113] hover:bg-[#27272A] text-white text-[11px] font-black tracking-wider px-2 py-0.5 rounded shrink-0 transition-colors"
              title="홈으로"
            >
              WK
            </Link>
            <span className="text-[13px] font-black tracking-tight truncate">
              {step === "omr" ? activeExam.shortTitle : "실시간 OMR"}
            </span>
          </div>
          {step === "omr" ? (
            <span className="text-[12px] font-black tabular-nums shrink-0">
              {answeredCount} / {activeQuestions.length}
            </span>
          ) : (
            <Link
              href="/"
              className="text-[12px] font-bold text-[#71717A] hover:text-[#111113] shrink-0 transition-colors"
            >
              ← 홈으로
            </Link>
          )}
        </div>
        {step === "omr" && (
          <div className="h-[3px] bg-[#E4E4E7] w-full">
            <div
              className="h-full bg-[#111113] transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
      </header>

      <main className="max-w-lg mx-auto px-5 pt-7 pb-28">
        {/* ================= STEP 1: EXAM + CLASS + NAME ================= */}
        {step === "info" && (
          <div>
            <div className="inline-flex items-center p-1 rounded-2xl bg-[#F4F4F5] border border-[#E4E4E7] gap-1 mb-6">
              <span className="px-3.5 py-1.5 rounded-xl bg-white text-[#111113] text-[12.5px] font-black shadow-sm">
                실시간 OMR 제출
              </span>
              <Link
                href="/vocab-check"
                className="px-3.5 py-1.5 rounded-xl text-[#71717A] hover:text-[#111113] text-[12.5px] font-bold transition-colors"
              >
                단어 오답 QR 입력
              </Link>
            </div>
            <div className="border-b border-[#E4E4E7] pb-5 mb-7">
              <h1 className="text-[24px] font-black tracking-tight leading-tight">
                실시간 OMR 답안 제출
              </h1>
              <p className="text-[13.5px] font-medium text-[#52525B] mt-1.5">
                교재·회차와 이름만 확인하고 답안을 제출하면 바로 채점됩니다.
              </p>
            </div>

            <form onSubmit={handleStart} className="space-y-6">
              {/* 1. 시험 세트 선택 */}
              <div>
                <label className="block text-[12px] font-black text-[#111113] mb-2">
                  시험 / 교재 선택
                </label>
                <div className="space-y-2">
                  {examSets.map((set) => {
                    const active = set.key === activeExam.key;
                    return (
                      <button
                        key={set.key}
                        type="button"
                        onClick={() => handleSelectExam(set.key)}
                        className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#111113] text-white border-[#111113]"
                            : "bg-white text-[#111113] border-[#D4D4D8] hover:border-[#111113]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[15px] font-black tracking-tight">
                            {set.title}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 tabular-nums shrink-0 ${
                              active
                                ? "bg-white/15 text-white"
                                : "bg-[#F4F4F5] text-[#52525B]"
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
              </div>

              {/* 2. DAY 필터 (ANTIFREEZE! VOL. 1 등 지원 시험만) */}
              {activeExam.supportsDayFilter && activeExam.dayOptions && (
                <div>
                  <div className="flex items-baseline justify-between mb-2">
                    <label className="text-[12px] font-black text-[#111113]">
                      제출 범위 (DAY 선택 · 복수 선택 가능)
                    </label>
                    <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                      {activeQuestions.length}문항 선택됨
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDays([])}
                      className={`py-2.5 text-[12.5px] font-black border transition-colors cursor-pointer ${
                        selectedDays.length === 0
                          ? "bg-[#111113] text-white border-[#111113]"
                          : "bg-white text-[#3F3F46] border-[#D4D4D8] hover:border-[#111113]"
                      }`}
                    >
                      전체 ({activeExam.questions.length})
                    </button>
                    {activeExam.dayOptions.map((day) => {
                      const picked = selectedDays.includes(day);
                      const count = activeExam.questions.filter(
                        (q) => q.day === day
                      ).length;
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => handleToggleDay(day)}
                          className={`py-2.5 text-[12.5px] font-bold border transition-colors tabular-nums cursor-pointer ${
                            picked
                              ? "bg-[#111113] text-white border-[#111113]"
                              : "bg-white text-[#111113] border-[#D4D4D8] hover:border-[#111113]"
                          }`}
                        >
                          {day} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. 수강 반 선택 */}
              <div>
                <label className="block text-[12px] font-black text-[#111113] mb-2">
                  수강 반
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {OMR_CLASS_OPTIONS.map((cls) => {
                    const active = className === cls;
                    const recommended = activeExam.targetClasses.includes(cls);
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setClassName(cls)}
                        className={`py-3 text-[14px] font-black border transition-colors relative cursor-pointer ${
                          active
                            ? "bg-[#111113] text-white border-[#111113]"
                            : recommended
                            ? "bg-[#FAFAFB] text-[#111113] border-[#111113]/40 hover:border-[#111113]"
                            : "bg-white text-[#71717A] border-[#D4D4D8] hover:border-[#111113] hover:text-[#111113]"
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. 이름 입력 */}
              <div>
                <label className="block text-[12px] font-black text-[#111113] mb-2">
                  이름
                </label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="본인 이름을 입력하세요 (예: 홍길동)"
                  autoComplete="name"
                  className="w-full border-b-[1.5px] border-[#111113] bg-[#F7F7F6] px-3.5 py-3 text-[15px] font-semibold placeholder:text-[#A1A1AA] focus:outline-none focus:bg-white"
                />
              </div>

              <button
                type="submit"
                className="w-full mt-4 bg-[#111113] text-white py-4 text-[15px] font-black flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer"
              >
                <span>OMR 답안 입력 시작 ({activeQuestions.length}문항)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* ================= STEP 2: OMR BUBBLE SHEET ================= */}
        {step === "omr" && (
          <div>
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-[#E4E4E7] gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#71717A] truncate">
                  {activeExam.title} · {scopeLabel}
                </p>
                <p className="text-[15px] font-black mt-0.5">
                  {className} · {studentName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep("info")}
                className="inline-flex items-center gap-1 text-[12px] font-bold text-[#52525B] border border-[#D4D4D8] px-2.5 py-1.5 hover:border-[#111113] hover:text-[#111113] shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                정보 수정
              </button>
            </div>

            <div className="space-y-8">
              {groupedSections.map((sec) => (
                <section key={sec.key}>
                  <div className="flex items-baseline justify-between pb-2 mb-3 border-b-[1.5px] border-[#111113]">
                    <h2 className="text-[14px] font-black">{sec.title}</h2>
                    <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                      {sec.meta}
                    </span>
                  </div>

                  <div className="divide-y divide-[#E4E4E7]">
                    {sec.items.map((q) => {
                      const selected = answers[String(q.num)];
                      return (
                        <div
                          key={q.num}
                          className="py-3.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[16px] font-black tabular-nums">
                                {String(q.num).padStart(2, "0")}
                              </span>
                              {hasVariedPoints && (
                                <span
                                  className={`text-[10.5px] font-bold px-1.5 py-0.5 tabular-nums ${
                                    q.points >= 3
                                      ? "bg-[#111113] text-white"
                                      : "bg-[#F4F4F5] text-[#71717A]"
                                  }`}
                                >
                                  {q.points}점
                                </span>
                              )}
                              {q.section && (
                                <span
                                  className={`text-[10.5px] font-bold px-1.5 py-0.5 ${
                                    q.section === "수업"
                                      ? "bg-[#111113] text-white"
                                      : "bg-[#F4F4F5] text-[#52525B]"
                                  }`}
                                >
                                  {q.section}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#71717A] truncate max-w-[130px] sm:max-w-[165px] mt-0.5">
                              {q.type}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            {[1, 2, 3, 4, 5].map((n) => {
                              const isPicked = selected === n;
                              return (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => handlePick(q.num, n)}
                                  className={`w-10 h-10 rounded-full text-[14px] font-black border-[1.5px] transition-all tabular-nums cursor-pointer ${
                                    isPicked
                                      ? "bg-[#111113] text-white border-[#111113] scale-105"
                                      : "bg-white text-[#27272A] border-[#D4D4D8] hover:border-[#111113]"
                                  }`}
                                >
                                  {n}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            {/* Sticky Bottom Submit Bar */}
            <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-[#111113] px-5 py-3.5">
              <div className="max-w-lg mx-auto">
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="w-full bg-[#111113] text-white py-3.5 text-[15px] font-black disabled:opacity-50 hover:opacity-90 active:scale-[0.99] transition-all tabular-nums cursor-pointer"
                >
                  {submitting
                    ? "채점 · 제출 중..."
                    : `답안 제출하기 (${answeredCount}/${activeQuestions.length})`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 3: SUBMITTED SUMMARY ================= */}
        {step === "done" && receipt && (
          <div className="pt-6 space-y-6">
            <div className="border-t-2 border-b border-[#111113] py-7">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-5 h-5 text-[#111113]" strokeWidth={2.2} />
                <span className="text-[11.5px] font-black tracking-wider uppercase tabular-nums">
                  SUBMITTED ·{" "}
                  {new Date(receipt.submittedAt).toLocaleTimeString("ko-KR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <h1 className="text-[24px] font-black tracking-tight leading-snug">
                {studentName} 학생,
                <br />
                답안 제출이 완료되었습니다!
              </h1>
              <p className="text-[13px] font-medium text-[#52525B] mt-2">
                {receipt.examTitle} ({receipt.scopeLabel}) · {className}
              </p>
            </div>

            {/* Score KPI Strip */}
            <div className="grid grid-cols-3 border border-[#111113] divide-x divide-[#111113] text-center tabular-nums">
              <div className="py-4 px-2">
                <p className="text-[11px] font-bold text-[#71717A]">맞힌 문항</p>
                <p className="text-[22px] font-black mt-1">
                  {receipt.correctCount}
                  <span className="text-[13px] font-bold text-[#71717A]">
                    /{receipt.totalQuestions}
                  </span>
                </p>
              </div>
              <div className="py-4 px-2">
                <p className="text-[11px] font-bold text-[#71717A]">정답률</p>
                <p className="text-[22px] font-black mt-1">{receipt.percentage}%</p>
              </div>
              <div className="py-4 px-2">
                <p className="text-[11px] font-bold text-[#71717A]">점수</p>
                <p className="text-[22px] font-black mt-1">
                  {receipt.score}
                  <span className="text-[13px] font-bold text-[#71717A]">
                    /{receipt.maxScore}
                  </span>
                </p>
              </div>
            </div>

            {/* Wrong Numbers Box */}
            <div className="bg-[#F7F7F6] border-l-2 border-[#111113] px-4 py-4">
              <p className="text-[12px] font-black text-[#111113] mb-2">
                다시 확인할 오답 문항 ({receipt.wrongCount}문항)
              </p>
              {receipt.wrongNumbers.length === 0 ? (
                <p className="text-[13px] font-bold text-[#166534]">
                  전 문항 정답입니다! 훌륭합니다.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5 tabular-nums">
                  {receipt.wrongNumbers.map((num) => (
                    <span
                      key={num}
                      className="inline-flex items-center px-2.5 py-1 bg-white border border-[#DC2626] text-[#DC2626] text-[12.5px] font-black"
                    >
                      {String(num).padStart(2, "0")}번
                    </span>
                  ))}
                </div>
              )}
              <p className="text-[11.5px] text-[#71717A] mt-3">
                아래에서 문항별 정답과 핵심 해설을 바로 확인할 수 있습니다. 틀린 문항 번호를 시험지에 표시해 두세요.
              </p>
            </div>

            {/* Instant Answer Key & Question-by-Question Review */}
            {receipt.questionResults && receipt.questionResults.length > 0 && (() => {
              const rows =
                reviewFilter === "wrong"
                  ? receipt.questionResults.filter((r) => !r.isCorrect)
                  : receipt.questionResults;

              return (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
                    <h2 className="text-[15px] font-black tracking-tight">
                      문항별 정답 확인
                    </h2>
                    <div className="flex items-center gap-1.5 text-[11.5px] font-bold">
                      <button
                        type="button"
                        onClick={() => setReviewFilter("all")}
                        className={`px-2.5 py-1 border transition-colors cursor-pointer ${
                          reviewFilter === "all"
                            ? "bg-[#111113] text-white border-[#111113]"
                            : "bg-white text-[#52525B] border-[#D4D4D8] hover:border-[#111113]"
                        }`}
                      >
                        전체 ({receipt.questionResults.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewFilter("wrong")}
                        className={`px-2.5 py-1 border transition-colors cursor-pointer ${
                          reviewFilter === "wrong"
                            ? "bg-[#DC2626] text-white border-[#DC2626]"
                            : "bg-white text-[#52525B] border-[#D4D4D8] hover:border-[#111113]"
                        }`}
                      >
                        오답만 ({receipt.wrongCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRationale((v) => !v)}
                        className="px-2.5 py-1 border border-[#D4D4D8] bg-[#FAFAFB] text-[#52525B] hover:border-[#111113] cursor-pointer"
                      >
                        {showRationale ? "해설 숨기기" : "해설 보기"}
                      </button>
                    </div>
                  </div>

                  {rows.length === 0 ? (
                    <div className="py-8 text-center text-[13px] font-bold text-[#166534] bg-[#EDF5F1]/60 border border-[#BBF7D0]">
                      오답 문항이 없습니다! 전 문항 정답입니다.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E4E4E7] border-b border-[#E4E4E7]">
                      {rows.map((r) => (
                        <div
                          key={r.num}
                          className={`py-3.5 px-2.5 space-y-1.5 ${
                            r.isCorrect ? "bg-white" : "bg-[#FCF2F1]/55"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 tabular-nums">
                            <div className="flex items-center gap-2 min-w-0">
                              {r.isCorrect ? (
                                <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
                              ) : (
                                <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                              )}
                              <span className="text-[14.5px] font-black text-[#111113]">
                                {String(r.num).padStart(2, "0")}번
                              </span>
                              {r.points > 1 && (
                                <span className="text-[10.5px] font-bold px-1.5 py-0.5 bg-[#F4F4F5] text-[#52525B]">
                                  {r.points}점
                                </span>
                              )}
                              <span className="text-[12px] font-semibold text-[#52525B] truncate">
                                {r.type}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 text-[13px] font-black">
                              {r.isCorrect ? (
                                <span className="px-2 py-0.5 bg-[#EDF5F1] text-[#166534]">
                                  정답 {CIRCLED_NUMS[r.correctAnswer] || r.correctAnswer}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5">
                                  <span className="text-[#71717A] text-[12px] font-bold">
                                    내 답{" "}
                                    <span className="text-[#DC2626]">
                                      {r.studentAnswer ? CIRCLED_NUMS[r.studentAnswer] || r.studentAnswer : "미응답"}
                                    </span>
                                  </span>
                                  <span className="text-[#A1A1AA]">→</span>
                                  <span className="px-2 py-0.5 bg-[#111113] text-white">
                                    정답 {CIRCLED_NUMS[r.correctAnswer] || r.correctAnswer}
                                  </span>
                                </span>
                              )}
                            </div>
                          </div>

                          {showRationale && (r.rationale || r.source) && (
                            <p className="pl-6 text-[12px] text-[#3F3F46] leading-relaxed">
                              {r.source && (
                                <span className="font-bold text-[#71717A] mr-1.5">
                                  [{r.source}]
                                </span>
                              )}
                              {r.rationale}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <button
              type="button"
              onClick={handleReset}
              className="w-full py-3.5 border border-[#111113] text-[13.5px] font-black text-[#111113] hover:bg-[#F4F4F5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              다른 범위 · 시험 추가 제출하기
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
