"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import toast from "react-hot-toast";
import { FileText, Loader2, CheckCircle, X, ChevronDown, ChevronUp, Pencil } from "lucide-react";

interface ParsedAnswer {
  question_number: number;
  correct_answer: string;
  explanation: string;
}

interface ExistingQuestion {
  id: string;
  question_number: number;
  question_text: string;
  question_type: string;
}

export function AnswerSheetUploadForm({
  examId,
  questions,
}: {
  examId: string;
  questions: ExistingQuestion[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answers, setAnswers] = useState<ParsedAnswer[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [fileName, setFileName] = useState("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      toast.error("PDF 파일만 업로드 가능합니다.");
      return;
    }
    setFileName(file.name);
    setAnswers([]);
    setParsing(true);

    const toastId = toast.loading("AI가 답지를 분석하고 있습니다...");
    try {
      const formData = new FormData();
      formData.append("pdf", file);
      if (questions.length > 0) {
        formData.append(
          "questions",
          JSON.stringify(
            questions.map((q) => ({
              question_number: q.question_number,
              question_text: q.question_text,
              question_type: q.question_type,
            }))
          )
        );
      }

      const res = await fetch("/api/parse-answer-sheet", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "분석 실패");
      }

      const data = await res.json();
      setAnswers(data.answers || []);
      toast.success(`${data.answers?.length || 0}개 문항의 정답/해설을 추출했습니다!`, {
        id: toastId,
      });
    } catch (error: any) {
      toast.error(error.message || "답지 분석 중 오류 발생", { id: toastId });
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  };

  const updateAnswer = (idx: number, field: keyof ParsedAnswer, value: string) => {
    setAnswers((prev) => prev.map((a, i) => (i === idx ? { ...a, [field]: value } : a)));
  };

  const handleApply = async () => {
    if (answers.length === 0) return toast.error("적용할 정답이 없습니다.");
    setSaving(true);
    const toastId = toast.loading("정답 및 해설 저장 중...");

    let updated = 0;
    let notFound = 0;

    try {
      for (const ans of answers) {
        const question = questions.find((q) => q.question_number === ans.question_number);
        if (!question) {
          notFound++;
          continue;
        }

        const { error } = await supabase
          .from("questions")
          .update({
            correct_answer: ans.correct_answer,
            explanation: ans.explanation,
          })
          .eq("id", question.id);

        if (error) throw new Error(error.message);
        updated++;
      }

      toast.success(
        `${updated}개 문항 업데이트 완료${notFound > 0 ? ` (미매칭 ${notFound}개)` : ""}`,
        { id: toastId }
      );
      setAnswers([]);
      setFileName("");
      setOpen(false);
      router.refresh();
    } catch (error: any) {
      toast.error(`저장 오류: ${error.message}`, { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <Button
        onClick={() => setOpen(true)}
        variant="outline"
        className="gap-2 border-teal-300 text-teal-600 hover:bg-teal-50"
      >
        <FileText className="w-4 h-4" /> 답지 업로드 (AI 정답·해설 추출)
      </Button>
    );
  }

  return (
    <Card className="border-teal-200">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-500" />
            답지 AI 파싱
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            <X className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-xs text-gray-500 mt-1">
          답지 PDF를 올리면 AI가 정답을 추출하고, 해설이 없는 문항은 자동으로 생성합니다.
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 파일 업로드 */}
        <div
          className="border-2 border-dashed border-teal-200 rounded-lg p-6 text-center cursor-pointer hover:bg-teal-50 transition-colors"
          onClick={() => !parsing && fileInputRef.current?.click()}
        >
          {parsing ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 text-teal-500 animate-spin" />
              <p className="text-sm text-gray-600">AI가 답지를 분석하고 있습니다...</p>
              <p className="text-xs text-gray-400">해설이 없는 문항은 자동으로 생성됩니다</p>
            </div>
          ) : fileName ? (
            <div className="flex flex-col items-center gap-2">
              <CheckCircle className="w-8 h-8 text-green-500" />
              <p className="text-sm font-medium text-gray-700">{fileName}</p>
              <p className="text-xs text-gray-400">다른 파일로 변경하려면 클릭</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <FileText className="w-8 h-8 text-teal-300" />
              <p className="text-sm text-gray-600">답지 PDF를 클릭해서 업로드</p>
              <p className="text-xs text-gray-400">정답표, 해설지 등</p>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {/* 추출 결과 */}
        {answers.length > 0 && (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-gray-700">
              추출된 정답 ({answers.length}개) — 확인 후 적용하세요
            </p>

            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {answers.map((ans, idx) => {
                const matched = questions.find((q) => q.question_number === ans.question_number);
                return (
                  <Card key={idx} className={`border ${matched ? "border-gray-200" : "border-red-200"}`}>
                    <div
                      className="flex items-center gap-2 p-3 cursor-pointer hover:bg-gray-50"
                      onClick={() => setExpanded(expanded === idx ? null : idx)}
                    >
                      <span className="text-sm font-bold text-gray-500 w-8 flex-shrink-0">
                        {ans.question_number}.
                      </span>
                      <span className="text-sm font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded flex-shrink-0">
                        정답: {ans.correct_answer || "—"}
                      </span>
                      <span className="text-xs text-gray-500 flex-1 truncate">
                        {ans.explanation || "해설 없음"}
                      </span>
                      {!matched && (
                        <span className="text-xs text-red-500 flex-shrink-0">미매칭</span>
                      )}
                      {expanded === idx ? (
                        <ChevronUp className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      )}
                    </div>

                    {expanded === idx && (
                      <div className="px-3 pb-3 border-t pt-3 space-y-3">
                        {matched && (
                          <p className="text-xs text-gray-400 truncate">
                            문제: {matched.question_text}
                          </p>
                        )}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <p className="text-xs text-gray-500 mb-1">정답</p>
                            <input
                              className="w-full border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:border-teal-400"
                              value={ans.correct_answer}
                              onChange={(e) => updateAnswer(idx, "correct_answer", e.target.value)}
                            />
                          </div>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                            해설
                            {!ans.explanation && (
                              <span className="text-orange-500">(AI 생성 예정)</span>
                            )}
                          </p>
                          <textarea
                            className="w-full border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:border-teal-400 resize-y min-h-[60px]"
                            value={ans.explanation}
                            onChange={(e) => updateAnswer(idx, "explanation", e.target.value)}
                            placeholder="해설을 입력하세요"
                          />
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>

            <Button
              onClick={handleApply}
              disabled={saving}
              className="w-full bg-teal-600 hover:bg-teal-700 text-white gap-2"
            >
              {saving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> 저장 중...</>
              ) : (
                <><Pencil className="w-4 h-4" /> {answers.length}개 문항에 정답·해설 적용</>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
