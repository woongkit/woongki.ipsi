"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import toast from "react-hot-toast";
import type { Exam, Question } from "@/types";

interface Props {
  exam: Exam;
  questions: Question[];
  loggedInStudent?: { id: string; name: string; student_code: string } | null;
}

export function ExamForm({ exam, questions, loggedInStudent }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const [step, setStep] = useState<"identify" | "exam">(loggedInStudent ? "exam" : "identify");
  const [studentName, setStudentName] = useState(loggedInStudent?.name || "");
  const [studentCode, setStudentCode] = useState(loggedInStudent?.student_code || "");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [identifying, setIdentifying] = useState(false);

  const answeredCount = questions.filter((q) => answers[q.id]?.trim()).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

  useEffect(() => {
    if (!loggedInStudent) return;
    supabase
      .from("submissions")
      .select("id")
      .eq("exam_id", exam.id)
      .eq("student_id", loggedInStudent.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) router.replace(`/submitted/${data.id}`);
      });
  }, []);

  const handleIdentify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) return toast.error("이름을 입력해주세요.");
    if (!studentCode.trim()) return toast.error("학번을 입력해주세요.");
    setIdentifying(true);
    try {
      const { data: student } = await supabase
        .from("students")
        .select("id, name")
        .eq("student_code", studentCode.trim())
        .single();
      if (!student) return toast.error("등록되지 않은 학번입니다.");
      if (student.name.trim() !== studentName.trim()) return toast.error("이름이 일치하지 않습니다.");

      const { data: existing } = await supabase
        .from("submissions")
        .select("id")
        .eq("exam_id", exam.id)
        .eq("student_id", student.id)
        .maybeSingle();
      if (existing) {
        router.push(`/submitted/${existing.id}`);
        return;
      }
      setStep("exam");
    } finally {
      setIdentifying(false);
    }
  };

  const handleSubmit = async () => {
    const unanswered = questions.filter((q) => !answers[q.id]?.trim());
    if (unanswered.length > 0) {
      const ok = window.confirm(
        `${unanswered.length}문제에 답을 입력하지 않았습니다. 그래도 제출하시겠습니까?`
      );
      if (!ok) return;
    }

    setLoading(true);
    try {
      let studentId: string | null = null;
      if (studentCode.trim()) {
        const { data: student } = await supabase
          .from("students")
          .select("id")
          .eq("student_code", studentCode.trim())
          .single();
        if (student) studentId = student.id;
      }

      let score = 0;
      const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
      const answerResults = questions.map((q) => {
        const studentAnswer = answers[q.id]?.trim() || "";
        // 오류 문항은 무조건 정답 처리
        if (q.is_voided) {
          score += q.points;
          return { question_id: q.id, student_answer: studentAnswer, is_correct: true };
        }
        // 주관식은 자동 채점 제외 — 선생님이 직접 점수 입력
        if (q.question_type === "short_answer") {
          return { question_id: q.id, student_answer: studentAnswer, is_correct: false };
        }
        const isCorrect = studentAnswer.toLowerCase() === q.correct_answer.trim().toLowerCase();
        if (isCorrect) score += q.points;
        return { question_id: q.id, student_answer: studentAnswer, is_correct: isCorrect };
      });

      const percentage = totalPoints > 0 ? Math.round((score / totalPoints) * 100) : 0;
      const submissionData: Record<string, unknown> = {
        exam_id: exam.id,
        student_name: studentName.trim(),
        score,
        total_points: totalPoints,
        percentage,
      };
      if (studentId) submissionData.student_id = studentId;

      const { data: submission, error } = await supabase
        .from("submissions")
        .insert([submissionData])
        .select()
        .single();

      if (error) {
        if (error.code === "23505") return toast.error("이미 이 시험에 응시하셨습니다.");
        throw error;
      }

      await supabase.from("submission_answers").insert(
        answerResults.map((a) => ({ ...a, submission_id: submission.id }))
      );

      router.push(`/submitted/${submission.id}`);
    } catch {
      toast.error("제출 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  /* ── 응시자 확인 단계 ── */
  if (step === "identify") {
    return (
      <div className="mt-4">
        <div className="y2k-gradient-border-2xl y2k-glow">
          <div className="bg-white rounded-[calc(1.25rem-1px)] p-6">
            <h2 className="text-[16px] font-black text-gray-900 mb-5">응시자 확인</h2>
            <form onSubmit={handleIdentify} className="space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-gray-400 mb-1.5">이름 *</label>
                <input
                  placeholder="이름을 입력하세요"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  autoFocus
                  className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-2.5 text-[14px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-pink-500/50 transition-all"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-gray-400 mb-1.5">학번 *</label>
                <input
                  placeholder="학번을 입력하세요"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-2.5 text-[14px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-pink-500/50 transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={identifying}
                className="w-full y2k-btn py-3 text-[14px] disabled:opacity-50 mt-2"
              >
                {identifying ? "확인 중..." : "답안 입력 시작 →"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  /* ── 답안 입력 단계 ── */
  return (
    <div className="space-y-4 pb-28">
      {/* 상단 정보 + 진행률 */}
      <div className="y2k-glass rounded-2xl px-4 py-3">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[13px] font-bold text-gray-700">{studentName}님</p>
          <span className="text-[13px] font-black y2k-gradient-text">
            {answeredCount} / {questions.length}
          </span>
        </div>
        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progress}%`,
              background: "linear-gradient(90deg, #ec4899, #a855f7, #6366f1)",
            }}
          />
        </div>
      </div>

      {/* 답안 카드 */}
      <div className="space-y-2.5">
        {questions.map((q) => {
          const answered = !!answers[q.id]?.trim();
          return (
            <div
              key={q.id}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 border transition-all ${
                answered
                  ? "bg-gray-100 border-violet-500/30"
                  : "bg-gray-100[0.03] border-white/8"
              }`}
            >
              {/* 문제 번호 */}
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-black flex-shrink-0 transition-all ${
                  answered
                    ? "text-gray-900"
                    : "bg-gray-100 text-gray-400"
                }`}
                style={answered ? {
                  background: "linear-gradient(135deg, #ec4899, #a855f7)",
                } : {}}
              >
                {q.question_number}
              </span>

              {/* 객관식 */}
              {q.question_type === "multiple_choice" ? (
                <div className="flex gap-2 flex-wrap">
                  {[1, 2, 3, 4, 5].map((n) => {
                    if (!q[`option_${n}` as keyof Question]) return null;
                    const selected = answers[q.id] === String(n);
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setAnswers({ ...answers, [q.id]: String(n) })}
                        className="w-9 h-9 rounded-full text-[13px] font-black border-2 transition-all"
                        style={selected ? {
                          background: "linear-gradient(135deg, #ec4899, #a855f7)",
                          border: "2px solid transparent",
                          color: "white",
                        } : {
                          background: "#f3f4f6",
                          borderColor: "#d1d5db",
                          color: "#374151",
                        }}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              ) : (
                /* 주관식 */
                <input
                  placeholder="답 입력"
                  value={answers[q.id] || ""}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  className="flex-1 bg-gray-100 border border-gray-200 rounded-xl px-3 py-1.5 text-[13px] text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-pink-500/40 transition-all h-9"
                />
              )}

              {/* 배점 */}
              <span className="text-[11px] text-gray-300 flex-shrink-0 ml-auto">
                {q.points}점
              </span>
            </div>
          );
        })}
      </div>

      {/* 제출 버튼 (fixed bottom) */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pb-6 pt-3 bg-gradient-to-t from-[#080818] to-transparent">
        <div className="max-w-2xl mx-auto">
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full y2k-btn py-4 text-[15px] disabled:opacity-50 shadow-2xl"
            style={{ boxShadow: "0 8px 32px rgba(168,85,247,0.4)" }}
          >
            {loading ? "채점 중..." : `제출하기 (${answeredCount}/${questions.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}
