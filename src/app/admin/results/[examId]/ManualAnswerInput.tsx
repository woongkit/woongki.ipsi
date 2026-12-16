"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import toast from "react-hot-toast";
import { PenLine, X, ChevronDown } from "lucide-react";

interface Question {
  id: string;
  question_number: number;
  question_type: string;
  correct_answer: string;
  points: number;
}

interface Student {
  id: string;
  name: string;
  class_name: string | null;
}

export function ManualAnswerInput({
  examId,
  questions,
}: {
  examId: string;
  questions: Question[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [open, setOpen] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [loadingAnswers, setLoadingAnswers] = useState(false);

  useEffect(() => {
    if (!open) return;
    supabase
      .from("students")
      .select("id, name, class_name")
      .order("class_name", { ascending: true })
      .then(({ data }) => setStudents(data || []));
  }, [open]);

  // 학생 선택 시 기존 답안 불러오기
  useEffect(() => {
    if (!selectedStudentId) {
      setAnswers({});
      return;
    }
    const load = async () => {
      setLoadingAnswers(true);
      const { data: sub } = await supabase
        .from("submissions")
        .select("id")
        .eq("exam_id", examId)
        .eq("student_id", selectedStudentId)
        .single();

      if (sub) {
        const res = await fetch(`/api/admin/submissions/${sub.id}/answers`);
        const data = await res.json();
        const map: Record<string, string> = {};
        for (const a of data.answers || []) {
          map[a.question_id] = a.student_answer ?? "";
        }
        setAnswers(map);
      } else {
        setAnswers({});
      }
      setLoadingAnswers(false);
    };
    load();
  }, [selectedStudentId]);

  const handleSave = async () => {
    if (!selectedStudentId) return toast.error("학생을 선택해주세요.");
    setSaving(true);
    const toastId = toast.loading("저장 중...");
    try {
      const res = await fetch("/api/admin/submissions/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exam_id: examId, student_id: selectedStudentId, answers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "저장 실패");
      toast.success("답안이 저장되었습니다!", { id: toastId });
      setOpen(false);
      setSelectedStudentId("");
      setAnswers({});
      router.refresh();
    } catch (e: any) {
      toast.error(e.message, { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  const mcQuestions = questions.filter((q) => q.question_type === "multiple_choice");
  const otherQuestions = questions.filter((q) => q.question_type !== "multiple_choice");

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-2 border-blue-300 text-blue-600 hover:bg-blue-50"
      >
        <PenLine className="w-4 h-4" /> 답안 직접 입력
      </Button>
    );
  }

  return (
    <div className="border border-blue-200 rounded-xl bg-white p-4 space-y-4">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PenLine className="w-4 h-4 text-blue-500" />
          <span className="font-semibold text-sm text-gray-800">답안 직접 입력 / 수정</span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => { setOpen(false); setSelectedStudentId(""); setAnswers({}); }}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* 학생 선택 */}
      <div>
        <label className="text-xs text-gray-500 mb-1 block">학생 선택</label>
        <div className="relative">
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm appearance-none bg-white pr-8 focus:outline-none focus:ring-2 focus:ring-blue-300"
          >
            <option value="">-- 학생을 선택하세요 --</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.class_name ? `[${s.class_name}] ` : ""}{s.name}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {selectedStudentId && (
        <>
          {loadingAnswers ? (
            <p className="text-xs text-gray-400 text-center py-4">기존 답안 불러오는 중...</p>
          ) : (
            <div className="space-y-4">
              {/* 객관식 */}
              {mcQuestions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 mb-2">객관식</p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {mcQuestions.map((q) => (
                      <div key={q.id} className="space-y-1">
                        <p className="text-xs text-gray-500 text-center">{q.question_number}번</p>
                        <select
                          value={answers[q.id] ?? ""}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          className="w-full border border-gray-300 rounded px-1 py-1.5 text-sm text-center appearance-none bg-white focus:outline-none focus:ring-2 focus:ring-blue-300"
                        >
                          <option value="">-</option>
                          {["1", "2", "3", "4", "5"].map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 주관식 / 단어 */}
              {otherQuestions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 mb-2">주관식 / 단어</p>
                  <div className="space-y-2">
                    {otherQuestions.map((q) => (
                      <div key={q.id} className="flex items-center gap-3">
                        <span className="text-xs text-gray-500 w-10 flex-shrink-0 text-right">{q.question_number}번</span>
                        <Badge className="text-xs bg-gray-100 text-gray-600 flex-shrink-0">
                          {q.question_type === "vocabulary" ? "단어" : "주관식"}
                        </Badge>
                        <Input
                          value={answers[q.id] ?? ""}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder="답 입력"
                          className="h-8 text-sm flex-1"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <Button
            onClick={handleSave}
            disabled={saving || loadingAnswers}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
          >
            {saving ? "저장 중..." : "저장하기"}
          </Button>
        </>
      )}
    </div>
  );
}
