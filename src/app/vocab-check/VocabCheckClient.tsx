"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import {
  calcVocabScore,
  parseWrongNumbersInput,
  VOCAB_CLASS_OPTIONS,
  type VocabClassId,
} from "@/lib/vocab-check";

export interface PublicVocabSession {
  id: string;
  title: string;
  class_name: string;
  test_date: string;
  total_questions: number;
  pass_score: number;
  is_active: boolean;
}

interface SubmitReceipt {
  sessionTitle: string;
  passScore: number;
  updatedExisting: boolean;
  submission: {
    id: string;
    class_name: string;
    student_name: string;
    wrong_numbers: number[];
    wrong_count: number;
    total_questions: number;
    score: number;
    passed: boolean;
    submitted_at: string;
  };
  wrongWords: Array<{ num: number; word: string; meaning: string }>;
}

export function VocabCheckClient({
  sessions,
  initialSessionId,
  initialClass,
}: {
  sessions: PublicVocabSession[];
  initialSessionId?: string;
  initialClass?: string;
}) {
  const defaultSession =
    sessions.find((s) => s.id === initialSessionId) || sessions[0] || null;

  const inferClass = (sess: PublicVocabSession | null): VocabClassId => {
    if (initialClass && VOCAB_CLASS_OPTIONS.includes(initialClass as VocabClassId)) {
      return initialClass as VocabClassId;
    }
    if (sess && VOCAB_CLASS_OPTIONS.includes(sess.class_name as VocabClassId)) {
      return sess.class_name as VocabClassId;
    }
    return "심학2";
  };

  const [step, setStep] = useState<"info" | "pick" | "done">("info");
  const [selectedSessionId, setSelectedSessionId] = useState<string>(defaultSession?.id || "");
  const [className, setClassName] = useState<VocabClassId>(inferClass(defaultSession));
  const [studentName, setStudentName] = useState("");

  const [wrongNumbers, setWrongNumbers] = useState<number[]>([]);
  const [quickInput, setQuickInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmitReceipt | null>(null);

  useEffect(() => {
    let mounted = true;
    async function hydrateStudentProfile() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (mounted && res.ok) {
          const data = await res.json();
          if (data?.role === "student" && data?.student?.name) {
            setStudentName((prev) => prev || data.student.name);
            const cls = data.student.class_name as VocabClassId;
            if (!initialClass && VOCAB_CLASS_OPTIONS.includes(cls)) {
              setClassName(cls);
              if (!initialSessionId) {
                const matchingSess = sessions.find((s) => s.class_name === cls);
                if (matchingSess) setSelectedSessionId(matchingSess.id);
              }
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
          if (!initialClass && VOCAB_CLASS_OPTIONS.includes(parsed?.className)) {
            setClassName(parsed.className as VocabClassId);
            if (!initialSessionId) {
              const matchingSess = sessions.find((s) => s.class_name === parsed.className);
              if (matchingSess) setSelectedSessionId(matchingSess.id);
            }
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
  }, [initialClass, initialSessionId, sessions]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || sessions[0] || null,
    [sessions, selectedSessionId]
  );

  const totalQuestions = activeSession?.total_questions || 50;
  const passScore = activeSession?.pass_score ?? 90;
  const wrongSet = useMemo(() => new Set(wrongNumbers), [wrongNumbers]);
  const liveScore = calcVocabScore(wrongNumbers.length, totalQuestions);
  const livePassed = liveScore >= passScore;

  const handleSelectSession = (sess: PublicVocabSession) => {
    setSelectedSessionId(sess.id);
    if (VOCAB_CLASS_OPTIONS.includes(sess.class_name as VocabClassId)) {
      setClassName(sess.class_name as VocabClassId);
    }
    setWrongNumbers([]);
    setQuickInput("");
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) {
      toast.error("진행 중인 단어시험이 없습니다.");
      return;
    }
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
    setStep("pick");
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const syncQuickTextFromArray = (arr: number[]) => {
    setQuickInput(arr.join(", "));
  };

  const handleQuickInputChange = (val: string) => {
    setQuickInput(val);
    const parsed = parseWrongNumbersInput(val, totalQuestions);
    setWrongNumbers(parsed);
  };

  const toggleNumber = (num: number) => {
    setWrongNumbers((prev) => {
      const next = prev.includes(num)
        ? prev.filter((n) => n !== num)
        : [...prev, num].sort((a, b) => a - b);
      syncQuickTextFromArray(next);
      return next;
    });
  };

  const handleClearAll = () => {
    setWrongNumbers([]);
    setQuickInput("");
  };

  const handleSubmit = async () => {
    if (!activeSession) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/vocab-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSession.id,
          className,
          studentName: studentName.trim(),
          wrongNumbers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "제출에 실패했습니다.");
      }
      setReceipt(data as SubmitReceipt);
      setStep("done");
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "제출 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditResubmit = () => {
    setStep("pick");
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
              {step === "pick" && activeSession ? activeSession.title : "단어 오답 QR"}
            </span>
          </div>
          {step === "pick" ? (
            <span
              className={`text-[12px] font-black tabular-nums px-2 py-0.5 shrink-0 ${
                livePassed
                  ? "bg-[#EDF5F1] text-[#166534]"
                  : "bg-[#FCF2F1] text-[#DC2626]"
              }`}
            >
              오답 {wrongNumbers.length}개 · {liveScore}점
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
      </header>

      <main className="max-w-lg mx-auto px-5 pt-7 pb-28">
        {step !== "pick" && (
          <div className="inline-flex items-center p-1 rounded-2xl bg-[#F4F4F5] border border-[#E4E4E7] gap-1 mb-6">
            <Link
              href="/omr"
              className="px-3.5 py-1.5 rounded-xl text-[#71717A] hover:text-[#111113] text-[12.5px] font-bold transition-colors"
            >
              실시간 OMR 제출
            </Link>
            <span className="px-3.5 py-1.5 rounded-xl bg-white text-[#111113] text-[12.5px] font-black shadow-sm">
              단어 오답 QR 입력
            </span>
          </div>
        )}
        {/* NO ACTIVE SESSIONS */}
        {sessions.length === 0 ? (
          <div className="pt-10 text-center space-y-3 border-t-2 border-b border-[#111113] py-12">
            <p className="text-[11px] font-black tracking-widest uppercase text-[#71717A]">
              NO ACTIVE VOCAB SESSION
            </p>
            <h1 className="text-[20px] font-black text-[#111113]">
              현재 열려 있는 단어시험이 없습니다.
            </h1>
            <p className="text-[13px] text-[#52525B]">
              선생님이 단어 오답 QR을 열어주시면 다시 스캔해 접속해 주세요.
            </p>
          </div>
        ) : step === "info" ? (
          /* ================= STEP 1: SESSION + CLASS + NAME ================= */
          <div>
            <div className="border-b-2 border-[#111113] pb-5 mb-7">
              <p className="text-[11px] font-bold tracking-[0.08em] text-[#71717A] uppercase mb-1.5">
                NO-LOGIN VOCAB WRONG RECORDER
              </p>
              <h1 className="text-[24px] font-black tracking-tight leading-tight">
                단어시험 오답 번호 입력
              </h1>
              <p className="text-[13px] font-medium text-[#52525B] mt-2">
                채점받은 시험지를 보고 <strong>틀린 문항 번호만</strong> 입력하면 점수와 오답이 자동 기록됩니다.
              </p>
            </div>

            <form onSubmit={handleStart} className="space-y-6">
              {/* 1. 단어시험 선택 */}
              <div>
                <label className="block text-[12px] font-black text-[#111113] mb-2">
                  오늘 본 단어시험
                </label>
                <div className="space-y-2">
                  {sessions.map((sess) => {
                    const active = sess.id === activeSession?.id;
                    return (
                      <button
                        key={sess.id}
                        type="button"
                        onClick={() => handleSelectSession(sess)}
                        className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#111113] text-white border-[#111113]"
                            : "bg-white text-[#111113] border-[#D4D4D8] hover:border-[#111113]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[15px] font-black tracking-tight">
                            {sess.title}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 tabular-nums shrink-0 ${
                              active
                                ? "bg-white/15 text-white"
                                : "bg-[#F4F4F5] text-[#52525B]"
                            }`}
                          >
                            총 {sess.total_questions}문항
                          </span>
                        </div>
                        <p
                          className={`text-[12px] mt-1 tabular-nums ${
                            active ? "text-white/75" : "text-[#71717A]"
                          }`}
                        >
                          {sess.test_date} · 대상 {sess.class_name} · 통과 기준 {sess.pass_score}점
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. 수강 반 */}
              <div>
                <label className="block text-[12px] font-black text-[#111113] mb-2">
                  수강 반
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {VOCAB_CLASS_OPTIONS.map((cls) => {
                    const active = className === cls;
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setClassName(cls)}
                        className={`py-3 text-[14px] font-black border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#111113] text-white border-[#111113]"
                            : "bg-white text-[#3F3F46] border-[#D4D4D8] hover:border-[#111113]"
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. 이름 */}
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
                <span>틀린 문항 번호 입력하기</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        ) : step === "pick" && activeSession ? (
          /* ================= STEP 2: WRONG NUMBERS PICKER ================= */
          <div className="space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7] gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#71717A] truncate">
                  {activeSession.title} (1–{totalQuestions}번)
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

            {/* Live Score Preview Strip */}
            <div className="grid grid-cols-3 border border-[#111113] divide-x divide-[#111113] text-center tabular-nums">
              <div className="py-3 px-2">
                <p className="text-[10.5px] font-bold text-[#71717A]">틀린 개수</p>
                <p className="text-[20px] font-black text-[#DC2626] mt-0.5">
                  {wrongNumbers.length}개
                </p>
              </div>
              <div className="py-3 px-2">
                <p className="text-[10.5px] font-bold text-[#71717A]">환산 점수</p>
                <p className="text-[20px] font-black text-[#111113] mt-0.5">
                  {liveScore}점
                </p>
              </div>
              <div className="py-3 px-2">
                <p className="text-[10.5px] font-bold text-[#71717A]">판정 ({passScore}점↑)</p>
                <p
                  className={`text-[15px] font-black mt-1.5 ${
                    livePassed ? "text-[#166534]" : "text-[#DC2626]"
                  }`}
                >
                  {livePassed ? "1차 통과 ✓" : "재시험 대상"}
                </p>
              </div>
            </div>

            {/* Method 1: Fast Text Input */}
            <div className="space-y-1.5">
              <label className="block text-[12px] font-black text-[#111113]">
                방법 1 · 틀린 번호 바로 입력 (쉼표·띄어쓰기 구분)
              </label>
              <input
                type="text"
                inputMode="text"
                value={quickInput}
                onChange={(e) => handleQuickInputChange(e.target.value)}
                placeholder="예: 3, 12, 17, 25 (다 맞았으면 비워두고 바로 제출)"
                className="w-full border-[1.5px] border-[#111113] bg-[#FAFAFB] focus:bg-white px-3.5 py-3 text-[14px] font-bold tabular-nums placeholder:font-normal placeholder:text-[#A1A1AA] focus:outline-none"
              />
            </div>

            {/* Selected Wrong Chips */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[12px] font-black text-[#111113]">
                방법 2 · 아래 번호판에서 틀린 번호 터치
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold border border-[#166534] bg-[#EDF5F1] text-[#166534] hover:opacity-85 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  다 맞음 (0개 · 100점)
                </button>
              </div>
            </div>

            {wrongNumbers.length > 0 && (
              <div className="p-3 bg-[#FCF2F1] border border-[#FECACA] space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#B91C1C]">
                  <span>선택한 오답 번호 ({wrongNumbers.length}개)</span>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="underline cursor-pointer"
                  >
                    전체 해제
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 tabular-nums">
                  {wrongNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => toggleNumber(num)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#DC2626] text-[#DC2626] text-[12px] font-black cursor-pointer"
                    >
                      <span>{num}번</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Method 2: One-Tap Number Grid */}
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 tabular-nums">
              {Array.from({ length: totalQuestions }, (_, i) => i + 1).map((num) => {
                const isWrong = wrongSet.has(num);
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => toggleNumber(num)}
                    className={`h-11 text-[14px] font-black border transition-all cursor-pointer ${
                      isWrong
                        ? "bg-[#DC2626] text-white border-[#DC2626] scale-[1.03]"
                        : "bg-white text-[#27272A] border-[#D4D4D8] hover:border-[#111113]"
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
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
                    ? "기록 저장 중..."
                    : wrongNumbers.length === 0
                    ? `전 문항 정답 제출하기 (100점)`
                    : `오답 ${wrongNumbers.length}개 제출하기 (${liveScore}점)`}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ================= STEP 3: SUBMITTED SUMMARY ================= */
          receipt && (
            <div className="pt-6 space-y-6">
              <div className="border-t-2 border-b border-[#111113] py-7">
                <div className="flex items-center gap-2 mb-3">
                  <CheckCircle2 className="w-5 h-5 text-[#111113]" strokeWidth={2.2} />
                  <span className="text-[11.5px] font-black tracking-wider uppercase tabular-nums">
                    {receipt.updatedExisting ? "UPDATED" : "RECORDED"} ·{" "}
                    {new Date(receipt.submission.submitted_at).toLocaleTimeString("ko-KR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <h1 className="text-[24px] font-black tracking-tight leading-snug">
                  {receipt.submission.student_name} 학생,
                  <br />
                  단어 오답 기록이 완료되었습니다!
                </h1>
                <p className="text-[13px] font-medium text-[#52525B] mt-2">
                  {receipt.sessionTitle} · {receipt.submission.class_name}
                </p>
              </div>

              <div className="grid grid-cols-3 border border-[#111113] divide-x divide-[#111113] text-center tabular-nums">
                <div className="py-4 px-2">
                  <p className="text-[11px] font-bold text-[#71717A]">맞힌 단어</p>
                  <p className="text-[22px] font-black mt-1">
                    {receipt.submission.total_questions - receipt.submission.wrong_count}
                    <span className="text-[13px] font-bold text-[#71717A]">
                      /{receipt.submission.total_questions}
                    </span>
                  </p>
                </div>
                <div className="py-4 px-2">
                  <p className="text-[11px] font-bold text-[#71717A]">환산 점수</p>
                  <p className="text-[22px] font-black mt-1">{receipt.submission.score}점</p>
                </div>
                <div className="py-4 px-2">
                  <p className="text-[11px] font-bold text-[#71717A]">결과</p>
                  <p
                    className={`text-[16px] font-black mt-2 ${
                      receipt.submission.passed ? "text-[#166534]" : "text-[#DC2626]"
                    }`}
                  >
                    {receipt.submission.passed ? "1차 통과 ✓" : "재시험 대상"}
                  </p>
                </div>
              </div>

              <div className="bg-[#F7F7F6] border-l-2 border-[#111113] px-4 py-4 space-y-3">
                <p className="text-[12px] font-black text-[#111113]">
                  기록된 오답 번호 ({receipt.submission.wrong_count}개)
                </p>
                {receipt.submission.wrong_numbers.length === 0 ? (
                  <p className="text-[13px] font-bold text-[#166534]">
                    전 문항 100점 완벽 통과입니다!
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 tabular-nums">
                    {receipt.submission.wrong_numbers.map((num) => (
                      <span
                        key={num}
                        className="inline-flex items-center px-2.5 py-1 bg-white border border-[#DC2626] text-[#DC2626] text-[12.5px] font-black"
                      >
                        {String(num).padStart(2, "0")}번
                      </span>
                    ))}
                  </div>
                )}

                {receipt.wrongWords.length > 0 && (
                  <div className="pt-2 border-t border-[#E4E4E7] space-y-1.5">
                    <p className="text-[11.5px] font-black text-[#111113]">
                      틀린 단어 바로 복습하기
                    </p>
                    <div className="divide-y divide-[#E4E4E7] bg-white border border-[#E4E4E7]">
                      {receipt.wrongWords.map((w) => (
                        <div
                          key={w.num}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-[12.5px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-black text-[#71717A] tabular-nums w-6">
                              {String(w.num).padStart(2, "0")}
                            </span>
                            <span className="font-black text-[#111113]">{w.word}</span>
                          </div>
                          <span className="text-[#52525B] text-right">{w.meaning}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!receipt.submission.passed && (
                  <p className="text-[11.5px] text-[#B91C1C] font-semibold">
                    ※ {receipt.passScore}점 미만으로 재시험 대상입니다. 틀린 번호의 단어를 바로 암기한 뒤 선생님께 재시험을 요청하세요.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleEditResubmit}
                className="w-full py-3.5 border border-[#111113] text-[13.5px] font-black text-[#111113] hover:bg-[#F4F4F5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                틀린 번호 수정해서 다시 제출하기
              </button>
            </div>
          )
        )}
      </main>
    </div>
  );
}
