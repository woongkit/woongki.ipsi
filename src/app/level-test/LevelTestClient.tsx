"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, ArrowRight, ChevronLeft } from "lucide-react";
import {
  LEVEL_TEST_MCQS,
  LEVEL_TEST_META,
  type LevelTestGrade,
} from "@/lib/level-test";

const GRADES: LevelTestGrade[] = ["고1", "고2", "고3"];
const QUICK_SCHOOLS = ["심학고", "교하고"];

const DOMAIN_SECTIONS: Array<{
  code: "Ⅰ" | "Ⅱ" | "Ⅲ";
  title: string;
  range: string;
}> = [
  { code: "Ⅰ", title: "Ⅰ. 어휘", range: "01–07번 · 25점" },
  { code: "Ⅱ", title: "Ⅱ. 어법", range: "08–12번 · 20점" },
  { code: "Ⅲ", title: "Ⅲ. 모의고사 독해", range: "13–17번 · 25점" },
];

export function LevelTestClient() {
  const [step, setStep] = useState<"info" | "omr" | "done">("info");
  const [school, setSchool] = useState("");
  const [grade, setGrade] = useState<LevelTestGrade | "">("");
  const [studentName, setStudentName] = useState("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<string>("");

  const answeredCount = LEVEL_TEST_MCQS.filter((q) => Boolean(answers[String(q.num)])).length;
  const progress = Math.round((answeredCount / LEVEL_TEST_MCQS.length) * 100);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!school.trim()) return toast.error("학교를 입력해 주세요.");
    if (!grade) return toast.error("학년을 선택해 주세요.");
    if (!studentName.trim()) return toast.error("이름을 입력해 주세요.");
    setStep("omr");
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectAnswer = (qNum: number, choice: number) => {
    setAnswers((prev) => ({ ...prev, [String(qNum)]: choice }));
  };

  const handleSubmit = async () => {
    const unanswered = LEVEL_TEST_MCQS.filter((q) => !answers[String(q.num)]).map((q) => q.num);
    if (unanswered.length > 0) {
      const ok = window.confirm(
        `아직 답을 고르지 않은 문항이 ${unanswered.length}개 있습니다 (${unanswered.join(", ")}번).\n그래도 제출할까요?`
      );
      if (!ok) return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/level-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          school: school.trim(),
          grade,
          studentName: studentName.trim(),
          answers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "제출에 실패했습니다.");
      }
      setSubmittedAt(
        new Date(data.submittedAt || Date.now()).toLocaleTimeString("ko-KR", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
      setStep("done");
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "제출 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111113] selection:bg-[#111113] selection:text-white">
      {/* Top Swiss Meta Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#111113]">
        <div className="max-w-lg mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center bg-[#111113] text-white text-[11px] font-black tracking-wider px-2 py-0.5">
              WK
            </span>
            <span className="text-[13px] font-black tracking-tight">LEVEL TEST</span>
          </div>
          {step === "omr" ? (
            <span className="text-[12px] font-black tabular-nums">
              {answeredCount} / {LEVEL_TEST_META.mcqCount}
            </span>
          ) : (
            <span className="text-[11px] font-bold text-[#71717A]">WOONGKEY ENGLISH</span>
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
        {/* ================= STEP 1: STUDENT INFO ================= */}
        {step === "info" && (
          <div>
            <div className="border-b-2 border-[#111113] pb-5 mb-7">
              <p className="text-[11px] font-bold tracking-[0.08em] text-[#71717A] uppercase mb-1.5">
                PART 01 · OMR SUBMISSION
              </p>
              <h1 className="text-[24px] font-black tracking-tight leading-tight">
                {LEVEL_TEST_META.title}
              </h1>
              <p className="text-[13px] font-medium text-[#52525B] mt-2">
                객관식 01–17번 답안을 입력하고 제출하면 됩니다.
              </p>
            </div>

            <form onSubmit={handleStart} className="space-y-6">
              {/* 학교 */}
              <div>
                <label className="block text-[12px] font-black text-[#111113] mb-2">
                  학교
                </label>
                <div className="flex gap-2 mb-2.5">
                  {QUICK_SCHOOLS.map((s) => {
                    const active = school === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSchool(s)}
                        className={`px-3.5 py-2 text-[13px] font-bold border transition-colors ${
                          active
                            ? "bg-[#111113] text-white border-[#111113]"
                            : "bg-white text-[#3F3F46] border-[#D4D4D8] hover:border-[#111113]"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  placeholder="학교명 직접 입력 (예: 심학고, 교하고)"
                  className="w-full border-b-[1.5px] border-[#111113] bg-[#F7F7F6] px-3.5 py-3 text-[15px] font-semibold placeholder:text-[#A1A1AA] focus:outline-none focus:bg-white"
                />
              </div>

              {/* 학년 */}
              <div>
                <label className="block text-[12px] font-black text-[#111113] mb-2">
                  학년 (예비 학년 기준)
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {GRADES.map((g) => {
                    const active = grade === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGrade(g)}
                        className={`py-3.5 text-[15px] font-black border transition-colors ${
                          active
                            ? "bg-[#111113] text-white border-[#111113]"
                            : "bg-white text-[#111113] border-[#D4D4D8] hover:border-[#111113]"
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 이름 */}
              <div>
                <label className="block text-[12px] font-black text-[#111113] mb-2">
                  이름
                </label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="본인 이름을 입력하세요"
                  className="w-full border-b-[1.5px] border-[#111113] bg-[#F7F7F6] px-3.5 py-3 text-[15px] font-semibold placeholder:text-[#A1A1AA] focus:outline-none focus:bg-white"
                />
              </div>

              <button
                type="submit"
                className="w-full mt-4 bg-[#111113] text-white py-4 text-[15px] font-black flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all"
              >
                <span>객관식 답안 입력 시작</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* ================= STEP 2: OMR 01~17 ================= */}
        {step === "omr" && (
          <div>
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-[#E4E4E7]">
              <div>
                <p className="text-[11px] font-bold text-[#71717A]">응시자</p>
                <p className="text-[15px] font-black">
                  {school} · {grade} · {studentName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep("info")}
                className="inline-flex items-center gap-1 text-[12px] font-bold text-[#52525B] border border-[#D4D4D8] px-2.5 py-1.5 hover:border-[#111113] hover:text-[#111113]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                정보 수정
              </button>
            </div>

            <div className="space-y-8">
              {DOMAIN_SECTIONS.map((sec) => {
                const items = LEVEL_TEST_MCQS.filter((q) => q.domain === sec.code);
                return (
                  <section key={sec.code}>
                    <div className="flex items-baseline justify-between pb-2 mb-3 border-b-[1.5px] border-[#111113]">
                      <h2 className="text-[14px] font-black">{sec.title}</h2>
                      <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                        {sec.range}
                      </span>
                    </div>

                    <div className="divide-y divide-[#E4E4E7]">
                      {items.map((q) => {
                        const selected = answers[String(q.num)];
                        return (
                          <div
                            key={q.num}
                            className="py-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-baseline gap-2 min-w-[54px]">
                              <span className="text-[16px] font-black tabular-nums">
                                {String(q.num).padStart(2, "0")}
                              </span>
                              <span className="text-[11px] font-semibold text-[#A1A1AA] tabular-nums">
                                {q.points}점
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              {[1, 2, 3, 4, 5].map((n) => {
                                const isPicked = selected === n;
                                return (
                                  <button
                                    key={n}
                                    type="button"
                                    onClick={() => handleSelectAnswer(q.num, n)}
                                    className={`w-10 h-10 rounded-full text-[14px] font-black border-[1.5px] transition-all tabular-nums ${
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
                  className="w-full bg-[#111113] text-white py-3.5 text-[15px] font-black disabled:opacity-50 hover:opacity-90 active:scale-[0.99] transition-all tabular-nums"
                >
                  {submitting
                    ? "제출 중..."
                    : `PART 1 객관식 제출하기 (${answeredCount}/${LEVEL_TEST_META.mcqCount})`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 3: SUBMITTED ================= */}
        {step === "done" && (
          <div className="pt-8">
            <div className="border-t-2 border-b border-[#111113] py-8">
              <div className="flex items-center gap-2.5 mb-3">
                <CheckCircle2 className="w-6 h-6 text-[#111113]" strokeWidth={2.2} />
                <span className="text-[12px] font-black tracking-wider uppercase">
                  SUBMITTED · {submittedAt}
                </span>
              </div>
              <h1 className="text-[24px] font-black tracking-tight leading-snug">
                {studentName} 학생,
                <br />
                PART 1 객관식 제출이 완료되었습니다!
              </h1>
              <p className="text-[14px] font-medium text-[#52525B] mt-3 leading-relaxed">
                휴대폰은 바로 덮어 두시고, 시험지의{" "}
                <strong className="text-[#111113] font-black">
                  PART 2 서술형 (18–22번)
                </strong>
                을 이어서 작성해 주세요.
              </p>
            </div>

            <div className="mt-6 bg-[#F7F7F6] border-l-2 border-[#111113] px-4 py-4 space-y-1.5 text-[13px] text-[#3F3F46]">
              <p className="font-black text-[#111113]">제출 정보</p>
              <p>
                {school} · {grade} · {studentName}
              </p>
              <p className="text-[12px] text-[#71717A] pt-1">
                채점 결과와 맞춤 분석은 선생님 개별 상담 때 안내됩니다.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
