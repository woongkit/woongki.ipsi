"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";

interface Question {
  id: string;
  question_number: number;
  question_text: string;
  question_type: string;
  correct_answer: string;
  points: number;
}

interface AnswerRow {
  question_id: string;
  student_answer: string | null;
  is_correct: boolean;
}

export function StudentAnswerDetail({
  submissionId,
  questions,
}: {
  submissionId: string;
  questions: Question[];
}) {
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<AnswerRow[] | null>(null);
  const [loading, setLoading] = useState(false);

  const toggle = async () => {
    if (!open && answers === null) {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/submissions/${submissionId}/answers`);
        const data = await res.json();
        setAnswers(data.answers || []);
      } catch {
        setAnswers([]);
      } finally {
        setLoading(false);
      }
    }
    setOpen((v) => !v);
  };

  const answerMap = Object.fromEntries(
    (answers || []).map((a) => [a.question_id, a])
  );

  const correctCount = (answers || []).filter((a) => a.is_correct).length;
  const wrongCount = (answers || []).filter((a) => !a.is_correct).length;

  return (
    <div>
      <button
        onClick={toggle}
        className="flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : open ? (
          <ChevronUp className="w-3.5 h-3.5" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" />
        )}
        문항별 보기
      </button>

      {open && answers !== null && (
        <div className="mt-3 p-3.5 bg-slate-100/80 border border-slate-200 rounded-xl space-y-2">
          {/* 요약 */}
          <div className="flex gap-3 text-xs mb-3 font-bold">
            <span className="text-emerald-700">✓ 정답 {correctCount}개</span>
            <span className="text-rose-700">✗ 오답 {wrongCount}개</span>
          </div>

          {/* 문항 그리드 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {questions.map((q) => {
              const ans = answerMap[q.id];
              const isCorrect = ans?.is_correct ?? false;
              const studentAnswer = ans?.student_answer ?? "-";

              return (
                <div
                  key={q.id}
                  className={`rounded-lg px-3 py-2 border text-xs shadow-sm bg-white ${
                    isCorrect
                      ? "border-emerald-300"
                      : "border-rose-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`font-bold ${isCorrect ? "text-emerald-800" : "text-rose-800"}`}>
                      {q.question_number}번
                    </span>
                    <span className={`text-base font-black leading-none ${isCorrect ? "text-emerald-600" : "text-rose-600"}`}>
                      {isCorrect ? "O" : "X"}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-slate-600 font-medium">
                      내 답: <span className={`font-bold ${isCorrect ? "text-emerald-800" : "text-rose-800"}`}>
                        {studentAnswer || "미응답"}
                      </span>
                    </p>
                    {!isCorrect && (
                      <p className="text-slate-600 font-medium">
                        정답: <span className="font-bold text-slate-900">{q.correct_answer}</span>
                      </p>
                    )}
                    <p className="text-slate-500 font-semibold">{q.points}점</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
