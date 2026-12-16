"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Trash2, ChevronDown, ChevronUp, Pencil, X, PlusCircle } from "lucide-react";
import toast from "react-hot-toast";
import type { Question, QuestionType } from "@/types";

const typeLabel: Record<string, string> = {
  multiple_choice: "객관식",
  short_answer: "주관식",
  vocabulary: "단어",
};

const typeColor: Record<string, string> = {
  multiple_choice: "bg-blue-100 text-blue-700",
  short_answer: "bg-green-100 text-green-700",
  vocabulary: "bg-purple-100 text-purple-700",
};

interface VocabPair {
  id?: string;
  word: string;
  meaning: string;
}

export function QuestionList({
  questions,
  examId,
}: {
  questions: Question[];
  examId: string;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Question>>({});
  const [editVocabPairs, setEditVocabPairs] = useState<VocabPair[]>([]);
  const [saving, setSaving] = useState(false);
  const [bulkPoints, setBulkPoints] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);
  const [originalAnswer, setOriginalAnswer] = useState<string>("");
  const [allCorrectId, setAllCorrectId] = useState<string | null>(null);
  const [regradeId, setRegradeId] = useState<string | null>(null);
  const [extraAnswerId, setExtraAnswerId] = useState<string | null>(null);
  const [extraAnswerInput, setExtraAnswerInput] = useState<string>("");
  const [voidingId, setVoidingId] = useState<string | null>(null);

  const openEdit = (q: Question) => {
    setEditingId(q.id);
    setEditForm({ ...q });
    setOriginalAnswer(q.correct_answer || "");
    setEditVocabPairs(
      q.vocabulary_items && q.vocabulary_items.length > 0
        ? q.vocabulary_items.map((v) => ({ id: v.id, word: v.word, meaning: v.meaning }))
        : [{ word: "", meaning: "" }]
    );
    setExpanded(null);
  };

  const closeEdit = () => {
    setEditingId(null);
    setEditForm({});
    setEditVocabPairs([]);
  };

  const saveEdit = async () => {
    if (!editForm.question_text?.trim()) return toast.error("문제 내용을 입력해주세요.");
    if (!editForm.correct_answer?.trim()) return toast.error("정답을 입력해주세요.");
    setSaving(true);
    try {
      const { vocabulary_items, created_at, id, exam_id, extra_answers, ...updateData } = editForm as Question;

      // question 업데이트 + 정답 변경 시 자동 재채점 (서버에서 service role key로 처리)
      const res = await fetch(`/api/admin/questions/${editingId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updateData, originalAnswer }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `저장 실패 (${res.status})`);
      }
      const data = await res.json();

      // 단어 문제인 경우 vocabulary_items 업데이트
      if (editForm.question_type === "vocabulary") {
        await supabase.from("vocabulary_items").delete().eq("question_id", editingId!);
        const validPairs = editVocabPairs.filter((p) => p.word.trim() && p.meaning.trim());
        if (validPairs.length > 0) {
          await supabase.from("vocabulary_items").insert(
            validPairs.map((p) => ({
              exam_id: examId,
              question_id: editingId!,
              word: p.word.trim(),
              meaning: p.meaning.trim(),
            }))
          );
        }
      }

      if (data.regraded) {
        toast.success(`문제가 수정되었고 ${data.updatedSubmissions}명 재채점 완료`);
      } else {
        toast.success("문제가 수정되었습니다.");
      }
      closeEdit();
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "수정 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleRegrade = async (questionId: string, questionNumber: number) => {
    if (!confirm(`${questionNumber}번 문제를 현재 정답 기준으로 재채점하시겠습니까?`)) return;
    setRegradeId(questionId);
    try {
      const res = await fetch(`/api/admin/questions/${questionId}/grade-override`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "regrade" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`재채점 완료 (${data.updatedSubmissions}명)`);
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "재채점 중 오류가 발생했습니다.");
    } finally {
      setRegradeId(null);
    }
  };

  const handleExtraAnswer = async (questionId: string) => {
    if (!extraAnswerInput.trim()) return toast.error("추가 정답을 입력해주세요.");
    try {
      // 1. 채점 처리
      const res = await fetch(`/api/admin/questions/${questionId}/grade-override`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "additional_answer", extra_answer: extraAnswerInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // 2. extra_answers 저장
      const saveRes = await fetch(`/api/admin/questions/${questionId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extra_answer: extraAnswerInput.trim() }),
      });
      if (!saveRes.ok) {
        const saveErr = await saveRes.json().catch(() => ({}));
        throw new Error(saveErr.error || "복수 정답 저장 실패");
      }

      toast.success(`복수 정답 처리 완료 (${data.updatedSubmissions}명 재채점)`);
      setExtraAnswerId(null);
      setExtraAnswerInput("");
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "오류가 발생했습니다.");
    }
  };

  const handleToggleVoid = async (q: Question) => {
    const willVoid = !q.is_voided;
    if (willVoid) {
      if (!confirm(`${q.question_number}번 문제를 오류 문항으로 처리하시겠습니까?\n모든 학생이 자동으로 정답 처리됩니다.`)) return;
    } else {
      if (!confirm(`${q.question_number}번 문제의 오류 처리를 해제하시겠습니까?\n이후 제출부터 정상 채점됩니다.`)) return;
    }
    setVoidingId(q.id);
    try {
      const res = await fetch(`/api/admin/questions/${q.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_voided: willVoid }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "처리 실패");
      }
      toast.success(willVoid ? `${q.question_number}번 오류 처리 완료` : `${q.question_number}번 오류 처리 해제`);
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "오류가 발생했습니다.");
    } finally {
      setVoidingId(null);
    }
  };

  const handleAllCorrect = async (questionId: string, questionNumber: number) => {
    if (!confirm(`${questionNumber}번 문제를 전원 정답 처리하시겠습니까?\n기존 제출 점수가 모두 재계산됩니다.`)) return;
    setAllCorrectId(questionId);
    try {
      const res = await fetch(`/api/admin/questions/${questionId}/grade-override`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "all_correct" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`전원 정답 처리 완료 (${data.updatedSubmissions}명 재채점)`);
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "오류가 발생했습니다.");
    } finally {
      setAllCorrectId(null);
    }
  };

  const deleteQuestion = async (id: string) => {
    if (!confirm("이 문제를 삭제하시겠습니까?")) return;
    const { error } = await supabase.from("questions").delete().eq("id", id);
    if (error) {
      toast.error("삭제 중 오류가 발생했습니다.");
    } else {
      toast.success("문제가 삭제되었습니다.");
      router.refresh();
    }
  };

  const applyBulkPoints = async () => {
    const val = parseFloat(bulkPoints);
    if (!val || val <= 0) return toast.error("올바른 배점을 입력해주세요.");
    if (!confirm(`전체 ${questions.length}개 문제의 배점을 ${val}점으로 변경하시겠습니까?`)) return;
    setBulkSaving(true);
    try {
      const { error } = await supabase
        .from("questions")
        .update({ points: val })
        .eq("exam_id", examId);
      if (error) throw error;
      toast.success(`전체 ${questions.length}개 문제 배점을 ${val}점으로 변경했습니다.`);
      setBulkPoints("");
      router.refresh();
    } catch {
      toast.error("배점 변경 중 오류가 발생했습니다.");
    } finally {
      setBulkSaving(false);
    }
  };

  if (questions.length === 0) {
    return (
      <div className="text-center text-gray-400 py-8 border border-dashed rounded-lg">
        아직 등록된 문제가 없습니다. 위에서 문제를 추가해주세요.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="font-bold text-slate-900 text-base">등록된 문제 ({questions.length}개)</h2>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-700 font-bold flex-shrink-0">배점 일괄 변경</span>
          <Input
            type="number"
            min={0.1}
            step={0.1}
            placeholder="점수"
            value={bulkPoints}
            onChange={(e) => setBulkPoints(e.target.value)}
            className="h-8 w-20 text-sm border-slate-300 text-slate-900 font-bold bg-white"
          />
          <span className="text-sm text-slate-600 font-bold flex-shrink-0">점</span>
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs border-slate-300 text-slate-800 font-bold hover:bg-slate-100"
            disabled={bulkSaving}
            onClick={applyBulkPoints}
          >
            {bulkSaving ? "변경 중..." : "전체 적용"}
          </Button>
        </div>
      </div>

      {/* 수정 모달 */}
      {editingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-white">
              <h3 className="font-semibold text-gray-800">문제 수정</h3>
              <Button variant="ghost" size="sm" onClick={closeEdit}>
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="p-4 space-y-4">
              {/* 문제 유형 */}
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
                      onClick={() => setEditForm({ ...editForm, question_type: t.value as QuestionType })}
                      className={`cursor-pointer px-4 py-2 text-sm ${
                        editForm.question_type === t.value
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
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
                    value={editForm.question_number ?? ""}
                    onChange={(e) => setEditForm({ ...editForm, question_number: parseInt(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>배점</Label>
                  <Input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={editForm.points ?? ""}
                    onChange={(e) => setEditForm({ ...editForm, points: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>

              {/* 문제 내용 */}
              <div className="space-y-2">
                <Label>문제 내용 *</Label>
                <Textarea
                  value={editForm.question_text ?? ""}
                  onChange={(e) => setEditForm({ ...editForm, question_text: e.target.value })}
                  rows={3}
                />
              </div>

              {/* 객관식 보기 */}
              {editForm.question_type === "multiple_choice" && (
                <div className="space-y-2">
                  <Label>보기</Label>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="flex items-center gap-2">
                      <span className="w-6 text-sm text-gray-500 flex-shrink-0">{n}.</span>
                      <Input
                        placeholder={`보기 ${n}`}
                        value={(editForm[`option_${n}` as keyof Question] as string) ?? ""}
                        onChange={(e) => setEditForm({ ...editForm, [`option_${n}`]: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* 단어 목록 */}
              {editForm.question_type === "vocabulary" && (
                <div className="space-y-2">
                  <Label>단어 목록</Label>
                  {editVocabPairs.map((pair, idx) => (
                    <div key={idx} className="flex gap-2">
                      <Input
                        placeholder="영단어"
                        value={pair.word}
                        onChange={(e) => {
                          const updated = [...editVocabPairs];
                          updated[idx].word = e.target.value;
                          setEditVocabPairs(updated);
                        }}
                      />
                      <Input
                        placeholder="뜻"
                        value={pair.meaning}
                        onChange={(e) => {
                          const updated = [...editVocabPairs];
                          updated[idx].meaning = e.target.value;
                          setEditVocabPairs(updated);
                        }}
                      />
                      {editVocabPairs.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditVocabPairs(editVocabPairs.filter((_, i) => i !== idx))}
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
                    onClick={() => setEditVocabPairs([...editVocabPairs, { word: "", meaning: "" }])}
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
                  {editForm.question_type === "multiple_choice" && (
                    <span className="text-gray-400 text-xs">(숫자 입력: 1, 2, 3, 4, 5)</span>
                  )}
                </Label>
                <Input
                  value={editForm.correct_answer ?? ""}
                  onChange={(e) => setEditForm({ ...editForm, correct_answer: e.target.value })}
                />
              </div>

              {/* 해설 */}
              <div className="space-y-2">
                <Label>해설 (선택)</Label>
                <Textarea
                  value={editForm.explanation ?? ""}
                  onChange={(e) => setEditForm({ ...editForm, explanation: e.target.value })}
                  rows={2}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  onClick={saveEdit}
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {saving ? "저장 중..." : "수정 완료"}
                </Button>
                <Button variant="outline" onClick={closeEdit}>
                  취소
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {questions.map((q) => (
        <div key={q.id} className="rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow">
          {/* 헤더 */}
          <div className="flex items-center justify-between gap-2 py-3 px-4">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="font-bold text-slate-800 text-sm flex-shrink-0">
                {q.question_number}번
              </span>
              <Badge className={`text-xs px-2 flex-shrink-0 ${typeColor[q.question_type]}`}>
                {typeLabel[q.question_type]}
              </Badge>
              <span className="text-xs font-bold text-slate-500 flex-shrink-0">{q.points}점</span>
              {q.is_voided && (
                <span className="text-xs bg-red-100 text-red-700 font-bold px-1.5 py-0.5 rounded border border-red-200 flex-shrink-0">오류</span>
              )}
              <span className="text-sm font-semibold text-slate-900 truncate">{q.question_text}</span>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setExpanded(expanded === q.id ? null : q.id)}
                className="p-1 h-auto"
              >
                {expanded === q.id ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openEdit(q)}
                className="p-1 h-auto text-blue-400 hover:text-blue-600"
              >
                <Pencil className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setExtraAnswerId(extraAnswerId === q.id ? null : q.id);
                  setExtraAnswerInput("");
                }}
                className="p-1 h-auto text-xs text-violet-500 hover:text-violet-700 font-bold"
                title="복수 정답 처리"
              >
                복수
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleRegrade(q.id, q.question_number)}
                disabled={regradeId === q.id}
                className="p-1 h-auto text-xs text-orange-500 hover:text-orange-700 font-bold"
                title="현재 정답 기준 재채점"
              >
                {regradeId === q.id ? "…" : "재채점"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleAllCorrect(q.id, q.question_number)}
                disabled={allCorrectId === q.id}
                className="p-1 h-auto text-xs text-emerald-500 hover:text-emerald-700 font-bold"
                title="전원 정답 처리"
              >
                {allCorrectId === q.id ? "…" : "전정"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleToggleVoid(q)}
                disabled={voidingId === q.id}
                className={`p-1 h-auto text-xs font-bold ${q.is_voided ? "text-red-500 hover:text-red-700" : "text-gray-400 hover:text-red-500"}`}
                title={q.is_voided ? "오류 처리 해제" : "오류 문항 처리"}
              >
                {voidingId === q.id ? "…" : "오류"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => deleteQuestion(q.id)}
                className="p-1 h-auto text-red-400 hover:text-red-600"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* 복수 정답 입력창 */}
          {extraAnswerId === q.id && (
            <div className="px-4 pb-3 border-t pt-3 flex items-center gap-2">
              <span className="text-xs text-violet-600 font-bold flex-shrink-0">추가 정답</span>
              <Input
                className="h-8 text-sm flex-1"
                placeholder="추가로 정답 처리할 답안 입력"
                value={extraAnswerInput}
                onChange={(e) => setExtraAnswerInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleExtraAnswer(q.id)}
                autoFocus
              />
              <Button
                size="sm"
                className="h-8 text-xs bg-violet-600 hover:bg-violet-700 text-white"
                onClick={() => handleExtraAnswer(q.id)}
              >
                적용
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 text-xs"
                onClick={() => { setExtraAnswerId(null); setExtraAnswerInput(""); }}
              >
                취소
              </Button>
            </div>
          )}

          {/* 펼쳐진 상세 */}
          {expanded === q.id && (
            <div className="px-4 pb-4 space-y-3 border-t border-slate-200 pt-3 bg-slate-50/50">
              <p className="text-sm text-slate-900 font-medium">{q.question_text}</p>

              {/* 객관식 보기 */}
              {q.question_type === "multiple_choice" && (
                <div className="space-y-1">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const opt = q[`option_${n}` as keyof Question] as string;
                    if (!opt) return null;
                    const isCorrect = q.correct_answer === String(n);
                    return (
                      <p
                        key={n}
                        className={`text-sm px-2.5 py-1.5 rounded-lg ${
                          isCorrect
                            ? "bg-emerald-100 text-emerald-900 font-bold border border-emerald-300"
                            : "text-slate-700 bg-white border border-slate-200"
                        }`}
                      >
                        <span className="font-bold mr-1">{n}.</span> {opt} {isCorrect && <span className="text-emerald-700 font-bold ml-2">✓ 정답</span>}
                      </p>
                    );
                  })}
                </div>
              )}

              {/* 단어 목록 */}
              {q.question_type === "vocabulary" && q.vocabulary_items && (
                <div className="grid grid-cols-2 gap-2">
                  {q.vocabulary_items.map((v) => (
                    <div key={v.id} className="text-sm bg-white border border-slate-200 rounded-lg px-3 py-1.5 shadow-sm">
                      <span className="font-bold text-slate-900">{v.word}</span>
                      <span className="text-slate-400 font-bold mx-2">—</span>
                      <span className="text-slate-700 font-medium">{v.meaning}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* 정답 & 해설 */}
              <div className="space-y-1 bg-white border border-slate-200 rounded-lg p-3">
                <p className="text-sm">
                  <span className="font-bold text-slate-700">정답: </span>
                  <span className="text-emerald-700 font-black text-base">{q.correct_answer}</span>
                </p>
                {q.extra_answers && q.extra_answers.length > 0 && (
                  <div className="flex flex-wrap gap-1 items-center">
                    <span className="text-sm font-bold text-slate-700">복수정답: </span>
                    {q.extra_answers.map((ans) => (
                      <span key={ans} className="inline-flex items-center gap-1 text-xs bg-violet-100 text-violet-800 border border-violet-300 rounded px-2 py-0.5 font-bold">
                        {ans}
                        <button
                          onClick={async () => {
                            if (!confirm(`복수정답 "${ans}" 처리를 취소하시겠습니까?\n해당 답안 제출 학생들이 오답 처리됩니다.`)) return;
                            const res = await fetch(`/api/admin/questions/${q.id}`, {
                              method: "PATCH",
                              credentials: "include",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ remove_extra_answer: ans }),
                            });
                            const data = await res.json();
                            if (!res.ok) return toast.error(data.error || "취소 실패");
                            toast.success(`복수정답 취소 완료 (${data.updatedSubmissions}명 재채점)`);
                            router.refresh();
                          }}
                          className="text-violet-500 hover:text-red-600 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {q.explanation && (
                  <p className="text-sm mt-1">
                    <span className="font-bold text-slate-700">해설: </span>
                    <span className="text-slate-800 font-medium">{q.explanation}</span>
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
