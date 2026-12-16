"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CheckCheck, Plus } from "lucide-react";
import toast from "react-hot-toast";
import type { Question } from "@/types";

const typeLabel: Record<string, string> = {
  multiple_choice: "객관식",
  short_answer: "주관식",
  vocabulary: "단어",
};

export function GradeOverrideSection({ questions }: { questions: Question[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [extraAnswers, setExtraAnswers] = useState<Record<string, string>>({});

  const override = async (questionId: string, type: "all_correct" | "additional_answer") => {
    const extra = extraAnswers[questionId]?.trim();
    if (type === "additional_answer" && !extra) {
      return toast.error("추가 정답을 입력해주세요.");
    }

    setLoading(questionId + type);
    const toastId = toast.loading(type === "all_correct" ? "전원 정답 처리 중..." : "복수 정답 적용 중...");
    try {
      const res = await fetch(`/api/admin/questions/${questionId}/grade-override`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, extra_answer: extra }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`완료! ${data.updatedSubmissions}명 점수 재계산됨`, { id: toastId });
      setExtraAnswers((prev) => ({ ...prev, [questionId]: "" }));
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "오류가 발생했습니다.", { id: toastId });
    } finally {
      setLoading(null);
    }
  };

  if (questions.length === 0) return null;

  return (
    <div className="border rounded-xl overflow-hidden bg-white">
      <div className="px-4 py-3 bg-amber-50 border-b">
        <p className="font-semibold text-sm text-amber-800">문제 정답 조정</p>
        <p className="text-xs text-amber-600 mt-0.5">점수가 즉시 재계산됩니다. 조정 후 석차를 다시 계산해주세요.</p>
      </div>
      <div className="divide-y">
        {questions.map((q) => (
          <div key={q.id} className="px-4 py-3 flex flex-wrap items-center gap-3">
            {/* 문제 정보 */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="font-bold text-slate-900 text-sm w-8">{q.question_number}번</span>
              <Badge className="text-xs bg-slate-100 text-slate-700 font-semibold border border-slate-200">{typeLabel[q.question_type]}</Badge>
              <span className="text-xs text-slate-600 font-bold">{q.points}점</span>
            </div>
            <span className="text-sm text-slate-900 font-medium flex-1 min-w-[120px] truncate">{q.question_text}</span>
            <span className="text-xs text-slate-600 font-medium flex-shrink-0">
              정답: <span className="font-bold text-slate-900">{q.correct_answer}</span>
            </span>

            {/* 액션 */}
            <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
              {/* 복수 정답 */}
              <div className="flex items-center gap-1">
                <Input
                  placeholder="추가 정답"
                  value={extraAnswers[q.id] ?? ""}
                  onChange={(e) => setExtraAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  className="h-7 w-24 text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1 border-blue-300 text-blue-600 hover:bg-blue-50"
                  disabled={loading === q.id + "additional_answer"}
                  onClick={() => override(q.id, "additional_answer")}
                >
                  <Plus className="w-3 h-3" />
                  복수 정답
                </Button>
              </div>

              {/* 전원 정답 */}
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1 border-green-300 text-green-600 hover:bg-green-50"
                disabled={loading === q.id + "all_correct"}
                onClick={() => {
                  if (confirm(`${q.question_number}번 문제를 전원 정답 처리하시겠습니까?`)) {
                    override(q.id, "all_correct");
                  }
                }}
              >
                <CheckCheck className="w-3 h-3" />
                전원 정답
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
