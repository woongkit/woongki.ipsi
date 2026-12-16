"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import toast from "react-hot-toast";
import { PlusCircle, X } from "lucide-react";
import type { QuestionType } from "@/types";

interface VocabPair {
  word: string;
  meaning: string;
}

const defaultForm = {
  question_number: 1,
  question_text: "",
  question_type: "multiple_choice" as QuestionType,
  option_1: "",
  option_2: "",
  option_3: "",
  option_4: "",
  option_5: "",
  correct_answer: "",
  explanation: "",
  points: 1,
};

export function AddQuestionForm({
  examId,
  nextNumber,
}: {
  examId: string;
  nextNumber: number;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ ...defaultForm, question_number: nextNumber });
  const [vocabPairs, setVocabPairs] = useState<VocabPair[]>([{ word: "", meaning: "" }]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.question_text.trim()) return toast.error("문제 내용을 입력해주세요.");
    if (!form.correct_answer.trim()) return toast.error("정답을 입력해주세요.");

    setLoading(true);
    try {
      const { data: question, error } = await supabase
        .from("questions")
        .insert([{ ...form, exam_id: examId }])
        .select()
        .single();

      if (error) throw error;

      // 단어 문제인 경우 단어 저장
      if (form.question_type === "vocabulary" && question) {
        const validPairs = vocabPairs.filter((p) => p.word.trim() && p.meaning.trim());
        if (validPairs.length > 0) {
          await supabase.from("vocabulary_items").insert(
            validPairs.map((p) => ({
              exam_id: examId,
              question_id: question.id,
              word: p.word.trim(),
              meaning: p.meaning.trim(),
            }))
          );
        }
      }

      toast.success("문제가 추가되었습니다!");
      setForm({ ...defaultForm, question_number: nextNumber + 1 });
      setVocabPairs([{ word: "", meaning: "" }]);
      router.refresh();
    } catch {
      toast.error("오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <Button
        onClick={() => setOpen(true)}
        className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
      >
        <PlusCircle className="w-4 h-4" /> 문제 추가하기
      </Button>
    );
  }

  return (
    <Card className="border-blue-200">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">새 문제 추가</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 문제 유형 선택 */}
          <div className="space-y-2">
            <Label>문제 유형</Label>
            <div className="flex gap-2 flex-wrap">
              {[
                { value: "multiple_choice", label: "객관식" },
                { value: "short_answer", label: "주관식" },
                { value: "vocabulary", label: "단어" },
              ].map((t) => (
                <Badge
                  key={t.value}
                  onClick={() =>
                    setForm({ ...form, question_type: t.value as QuestionType })
                  }
                  className={`cursor-pointer px-4 py-2 text-sm font-semibold transition-colors ${
                    form.question_type === t.value
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200"
                  }`}
                >
                  {t.label}
                </Badge>
              ))}
            </div>
          </div>

          {/* 문제 번호 & 배점 */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>문제 번호</Label>
              <Input
                type="number"
                min={1}
                value={form.question_number}
                onChange={(e) =>
                  setForm({ ...form, question_number: parseInt(e.target.value) })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>배점</Label>
              <Input
                type="number"
                min={0.1}
                step={0.1}
                value={form.points}
                onChange={(e) =>
                  setForm({ ...form, points: parseFloat(e.target.value) || 1 })
                }
              />
            </div>
          </div>

          {/* 문제 내용 */}
          <div className="space-y-2">
            <Label>문제 내용 *</Label>
            <Textarea
              placeholder="문제를 입력하세요"
              value={form.question_text}
              onChange={(e) => setForm({ ...form, question_text: e.target.value })}
              rows={3}
            />
          </div>

          {/* 객관식 보기 */}
          {form.question_type === "multiple_choice" && (
            <div className="space-y-2">
              <Label>보기 (해당하는 번호까지 입력)</Label>
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="flex items-center gap-2">
                  <span className="w-6 text-sm font-bold text-slate-600 flex-shrink-0">{["①", "②", "③", "④", "⑤"][n - 1]}</span>
                  <Input
                    placeholder={`보기 ${n}`}
                    value={form[`option_${n}` as keyof typeof form] as string}
                    onChange={(e) =>
                      setForm({ ...form, [`option_${n}`]: e.target.value })
                    }
                  />
                </div>
              ))}
            </div>
          )}

          {/* 단어 목록 */}
          {form.question_type === "vocabulary" && (
            <div className="space-y-2">
              <Label>단어 목록</Label>
              {vocabPairs.map((pair, idx) => (
                <div key={idx} className="flex gap-2">
                  <Input
                    placeholder="영단어"
                    value={pair.word}
                    onChange={(e) => {
                      const updated = [...vocabPairs];
                      updated[idx].word = e.target.value;
                      setVocabPairs(updated);
                    }}
                  />
                  <Input
                    placeholder="뜻"
                    value={pair.meaning}
                    onChange={(e) => {
                      const updated = [...vocabPairs];
                      updated[idx].meaning = e.target.value;
                      setVocabPairs(updated);
                    }}
                  />
                  {vocabPairs.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setVocabPairs(vocabPairs.filter((_, i) => i !== idx))
                      }
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVocabPairs([...vocabPairs, { word: "", meaning: "" }])}
                className="gap-1"
              >
                <PlusCircle className="w-3 h-3" /> 단어 추가
              </Button>
            </div>
          )}

          {/* 정답 */}
          <div className="space-y-2">
            <Label>
              정답 *{" "}
              {form.question_type === "multiple_choice" && (
                <span className="text-slate-500 font-medium text-xs">(숫자 입력: 1, 2, 3, 4, 5)</span>
              )}
            </Label>
            <Input
              placeholder={
                form.question_type === "multiple_choice"
                  ? "예) 3"
                  : "정답을 입력하세요"
              }
              value={form.correct_answer}
              onChange={(e) => setForm({ ...form, correct_answer: e.target.value })}
            />
          </div>

          {/* 해설 */}
          <div className="space-y-2">
            <Label>해설 (선택)</Label>
            <Textarea
              placeholder="정답 해설을 입력하세요"
              value={form.explanation}
              onChange={(e) => setForm({ ...form, explanation: e.target.value })}
              rows={2}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {loading ? "저장 중..." : "문제 저장"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              취소
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
