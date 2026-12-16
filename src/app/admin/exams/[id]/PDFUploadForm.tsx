"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import toast from "react-hot-toast";
import { FileUp, Loader2, CheckCircle, Trash2, X, ChevronDown, ChevronUp, FileSpreadsheet, AlertCircle } from "lucide-react";

interface ParsedQuestion {
  question_number: number;
  question_type: "multiple_choice" | "short_answer" | "vocabulary";
  question_text: string;
  option_1: string;
  option_2: string;
  option_3: string;
  option_4: string;
  option_5: string;
  correct_answer: string;
  explanation: string;
  points: number;
  vocabulary_items: { word: string; meaning: string }[];
}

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

export function PDFUploadForm({ examId, startNumber = 1 }: { examId: string; startNumber?: number }) {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [questions, setQuestions] = useState<ParsedQuestion[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [fileName, setFileName] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [referenceText, setReferenceText] = useState("");
  const [showRefInput, setShowRefInput] = useState(false);
  const [refFileName, setRefFileName] = useState("");
  const refFileInputRef = useRef<HTMLInputElement>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (parsing) {
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [parsing]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      toast.error("PDF 파일만 업로드 가능합니다.");
      return;
    }
    setFileName(file.name);
    setQuestions([]);
    setWarning(null);
    setParsing(true);

    const toastId = toast.loading("PDF 분석 중... 잠시 기다려주세요");
    try {
      const formData = new FormData();
      formData.append("pdf", file);
      if (referenceText.trim()) formData.append("referenceText", referenceText.trim());

      const res = await fetch("/api/parse-pdf", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "분석 실패");
      }

      const data = await res.json();
      const parsed: ParsedQuestion[] = data.questions || [];
      const { data: maxQ } = await supabase
        .from("questions")
        .select("question_number")
        .eq("exam_id", examId)
        .order("question_number", { ascending: false })
        .limit(1)
        .single();
      const lastNumber = maxQ?.question_number ?? 0;
      const remapped = lastNumber === 0
        ? parsed  // 기존 문제 없으면 PDF 원본 번호 그대로
        : parsed.map((q, i) => ({ ...q, question_number: lastNumber + i + 1 }));
      setQuestions(remapped);
      if (data.warning) {
        setWarning(data.warning);
        toast.error(data.warning, { id: toastId, duration: 8000 });
      } else {
        setWarning(null);
        toast.success(`${data.questions?.length || 0}개 문제를 추출했습니다!`, { id: toastId });
      }
    } catch (error: any) {
      toast.error(error.message || "PDF 분석 중 오류 발생", { id: toastId });
    } finally {
      setParsing(false);
    }
  };

  const updateQuestion = (idx: number, field: string, value: string | number) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, [field]: value } : q))
    );
  };

  const removeQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (questions.length === 0) return toast.error("저장할 문제가 없습니다.");
    setSaving(true);
    const toastId = toast.loading("저장 중...");

    try {
      for (const q of questions) {
        const { vocabulary_items } = q;
        const insertData = {
          exam_id: examId,
          question_number: Math.round(Number(q.question_number) || 1),
          question_type: q.question_type,
          question_text: q.question_text,
          option_1: q.option_1 || "",
          option_2: q.option_2 || "",
          option_3: q.option_3 || "",
          option_4: q.option_4 || "",
          option_5: q.option_5 || "",
          correct_answer: q.correct_answer || "",
          explanation: q.explanation || "",
          points: Number(q.points) || 1,
        };

        const { data: savedQ, error } = await supabase
          .from("questions")
          .insert([insertData])
          .select()
          .single();

        if (error) {
          console.error("문제 저장 오류:", error, insertData);
          throw new Error(error.message);
        }

        if (q.question_type === "vocabulary" && vocabulary_items?.length > 0 && savedQ) {
          const validItems = vocabulary_items.filter((v) => v.word?.trim() && v.meaning?.trim());
          if (validItems.length > 0) {
            const { error: vocabError } = await supabase.from("vocabulary_items").insert(
              validItems.map((v) => ({
                exam_id: examId,
                question_id: savedQ.id,
                word: v.word.trim(),
                meaning: v.meaning.trim(),
              }))
            );
            if (vocabError) console.error("단어 저장 오류:", vocabError);
          }
        }
      }

      toast.success(`${questions.length}개 문제가 저장되었습니다!`, { id: toastId });
      setQuestions([]);
      setFileName("");
      setOpen(false);
      router.refresh();
    } catch (error: any) {
      console.error("저장 최종 오류:", error);
      toast.error(`저장 오류: ${error?.message || "알 수 없는 오류"}`, { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <Button
        onClick={() => setOpen(true)}
        variant="outline"
        className="gap-2 border-orange-300 text-orange-600 hover:bg-orange-50"
      >
        <FileUp className="w-4 h-4" /> PDF로 문제 한번에 불러오기
      </Button>
    );
  }

  return (
    <Card className="border-orange-200">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <FileUp className="w-4 h-4 text-orange-500" />
            PDF 문제 자동 추출
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            <X className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-xs text-slate-600 font-medium mt-1">
          시험지 PDF를 올리면 AI가 문제를 자동으로 추출합니다.
          {startNumber > 1 && (
            <span className="ml-1 text-orange-600 font-bold">{startNumber}번부터 이어서 저장됩니다.</span>
          )}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 원문 입력 */}
        <div>
          <button
            type="button"
            className="text-xs font-semibold text-orange-600 underline mb-1"
            onClick={() => setShowRefInput((v) => !v)}
          >
            {showRefInput ? "원문 입력 닫기" : "원문(지문) 제공 — AI 정답 추론 정확도 향상"}
          </button>
          {showRefInput && (
            <div className="space-y-2 mt-1">
              {/* 엑셀 업로드 */}
              <div
                className="flex items-center gap-2 border border-orange-200 rounded-lg px-3 py-2 cursor-pointer hover:bg-orange-50 transition-colors"
                onClick={() => refFileInputRef.current?.click()}
              >
                <FileSpreadsheet className="w-4 h-4 text-orange-500 flex-shrink-0" />
                {refFileName ? (
                  <span className="text-sm font-semibold text-slate-800 flex-1 truncate">{refFileName}</span>
                ) : (
                  <span className="text-sm font-medium text-slate-600 flex-1">엑셀 파일로 원문 업로드 (.xlsx, .xls)</span>
                )}
                {refFileName && (
                  <button
                    type="button"
                    className="text-slate-400 hover:text-rose-600"
                    onClick={(e) => { e.stopPropagation(); setRefFileName(""); setReferenceText(""); }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <input
                  ref={refFileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setRefFileName(file.name);
                    const reader = new FileReader();
                    reader.onload = async (ev) => {
                      try {
                        const XLSX = await import("xlsx");
                        const wb = XLSX.read(ev.target?.result, { type: "array" });
                        const texts: string[] = [];
                        wb.SheetNames.forEach((name) => {
                          const ws = wb.Sheets[name];
                          const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });
                          rows.forEach((row: any[]) => {
                            const line = row.map((c: any) => String(c ?? "").trim()).filter(Boolean).join(" ");
                            if (line) texts.push(line);
                          });
                        });
                        setReferenceText(texts.join("\n"));
                        toast.success("원문 파일을 불러왔습니다.");
                      } catch {
                        toast.error("엑셀 파일 읽기 실패");
                      }
                    };
                    reader.readAsArrayBuffer(file);
                    e.target.value = "";
                  }}
                />
              </div>
              {/* 직접 입력 */}
              <textarea
                className="w-full border border-orange-200 rounded-lg p-2 text-sm text-gray-700 resize-y min-h-[80px] focus:outline-none focus:ring-1 focus:ring-orange-400"
                placeholder="또는 원문을 직접 붙여넣으세요."
                value={referenceText}
                onChange={(e) => { setReferenceText(e.target.value); setRefFileName(""); }}
              />
            </div>
          )}
        </div>

        {/* 파일 업로드 */}
        <div
          className="border-2 border-dashed border-orange-200 rounded-lg p-6 text-center cursor-pointer hover:bg-orange-50 transition-colors"
          onClick={() => fileInputRef.current?.click()}
        >
          {parsing ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 text-orange-500 animate-spin" />
              <p className="text-sm text-gray-600">AI가 문제를 분석하고 있습니다...</p>
              <p className="text-xs text-gray-400">
                경과 시간: {elapsed}초{elapsed >= 30 ? " — 문제가 많을수록 오래 걸려요" : ""}
              </p>
              <div className="w-40 h-1.5 bg-orange-100 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-orange-400 rounded-full transition-all duration-1000"
                  style={{ width: `${Math.min((elapsed / 90) * 100, 95)}%` }}
                />
              </div>
            </div>
          ) : fileName ? (
            <div className="flex flex-col items-center gap-2">
              <CheckCircle className="w-8 h-8 text-green-500" />
              <p className="text-sm font-medium text-gray-700">{fileName}</p>
              <p className="text-xs text-gray-400">다른 파일을 클릭해서 변경</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <FileUp className="w-8 h-8 text-orange-300" />
              <p className="text-sm text-gray-600">PDF 파일을 클릭해서 업로드</p>
              <p className="text-xs text-gray-400">시험지, 문제집 등</p>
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

        {/* 대용량 시험지 분할 업로드 안내 팁 */}
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900 space-y-1.5">
          <p className="font-bold flex items-center gap-1.5 text-amber-800">
            💡 PDF 업로드 꿀팁 (문항 수가 많은 경우)
          </p>
          <p className="leading-relaxed">
            영어 시험지는 긴 지문과 5개 보기, 해설이 함께 생성되므로, <strong>20문항 이상의 시험지는 10~15문항(약 3~4페이지)씩 나누어 업로드</strong>하시는 것이 가장 안정적이고 정확합니다.
          </p>
          <p className="text-amber-800 font-medium">
            앞부분을 먼저 <strong>[저장]</strong>한 후 뒷부분 PDF를 올리시면, 기존 문제 번호 뒤로 <strong>자동으로 번호가 이어서 등록</strong>됩니다.
          </p>
        </div>

        {/* 일부 문제만 추출되었을 때 안내 배너 */}
        {warning && (
          <div className="bg-orange-100 border border-orange-300 rounded-xl p-4 text-xs text-orange-950 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-orange-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              <p className="font-bold text-[13px] text-orange-900">⚠️ 시험지 분량으로 인해 일부 문제만 먼저 추출되었습니다</p>
              <p className="leading-relaxed text-orange-800">{warning}</p>
            </div>
          </div>
        )}

        {/* 추출된 문제 미리보기 */}
        {questions.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-700">
                추출된 문제 ({questions.length}개 · 총 {Math.round(questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0) * 10) / 10}점) — 확인 후 저장하세요
              </p>
              <div className="flex gap-2">
                <Badge className="bg-orange-100 text-orange-700">
                  수정 가능
                </Badge>
              </div>
            </div>

            {/* 배점 일괄 설정 */}
            <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">
              <span className="text-sm text-orange-700 font-medium flex-shrink-0">배점 일괄 설정</span>
              <Input
                type="number"
                step="any"
                min={0.5}
                placeholder="예: 2.5"
                className="h-8 w-24 text-sm"
                id="bulk-points-input"
              />
              <span className="text-sm text-orange-600 flex-shrink-0">점</span>
              <Button
                type="button"
                size="sm"
                className="h-8 bg-orange-500 hover:bg-orange-600 text-white text-xs"
                onClick={() => {
                  const input = document.getElementById("bulk-points-input") as HTMLInputElement;
                  const val = parseFloat(input.value);
                  if (!val || val <= 0) return toast.error("올바른 배점을 입력해주세요.");
                  setQuestions((prev) => prev.map((q) => ({ ...q, points: val })));
                  toast.success(`전체 ${questions.length}개 문제 배점을 ${val}점으로 설정했습니다.`);
                }}
              >
                전체 적용
              </Button>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {questions.map((q, idx) => (
                <Card key={idx} className="border-slate-200 bg-white shadow-sm">
                  <div
                    className="flex items-center gap-2 p-3 cursor-pointer hover:bg-slate-50 transition-colors"
                    onClick={() => setExpanded(expanded === idx ? null : idx)}
                  >
                    <span className="text-sm font-bold text-slate-900 w-6 flex-shrink-0">
                      {q.question_number}.
                    </span>
                    <Badge className={`text-xs px-2 flex-shrink-0 font-bold ${typeColor[q.question_type]}`}>
                      {typeLabel[q.question_type]}
                    </Badge>
                    <span className="text-sm text-slate-800 font-medium flex-1 truncate">
                      {q.question_text}
                    </span>
                    <span className="text-xs text-slate-600 font-bold flex-shrink-0">{q.points}점</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="p-1 h-auto text-slate-400 hover:text-rose-600 flex-shrink-0"
                      onClick={(e) => { e.stopPropagation(); removeQuestion(idx); }}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                    {expanded === idx ? (
                      <ChevronUp className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    )}
                  </div>

                  {expanded === idx && (
                    <div className="px-3 pb-3 border-t border-slate-100 space-y-2 pt-3 bg-slate-50/50">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-xs text-slate-700 font-semibold mb-1">문제 번호</p>
                          <Input
                            type="number"
                            value={q.question_number}
                            onChange={(e) => updateQuestion(idx, "question_number", parseInt(e.target.value) || 1)}
                            className="text-sm h-8 bg-white border-slate-300 text-slate-900"
                          />
                        </div>
                        <div>
                          <p className="text-xs text-slate-700 font-semibold mb-1">배점</p>
                          <Input
                            type="number"
                            step="any"
                            value={q.points}
                            onChange={(e) => updateQuestion(idx, "points", parseFloat(e.target.value) || 0)}
                            className="text-sm h-8 bg-white border-slate-300 text-slate-900"
                          />
                        </div>
                      </div>

                      <div>
                        <p className="text-xs text-slate-700 font-semibold mb-1">문제 내용</p>
                        <Input
                          value={q.question_text}
                          onChange={(e) => updateQuestion(idx, "question_text", e.target.value)}
                          className="text-sm h-8 bg-white border-slate-300 text-slate-900"
                        />
                      </div>

                      {q.question_type === "multiple_choice" && (
                        <div className="space-y-1">
                          <p className="text-xs text-slate-700 font-semibold">보기</p>
                          {[1,2,3,4,5].map((n) => {
                            const val = q[`option_${n}` as keyof ParsedQuestion] as string;
                            return (
                              <Input
                                key={n}
                                placeholder={`보기 ${n}`}
                                value={val || ""}
                                onChange={(e) => updateQuestion(idx, `option_${n}`, e.target.value)}
                                className="text-sm h-8"
                              />
                            );
                          })}
                        </div>
                      )}

                      {q.question_type === "vocabulary" && q.vocabulary_items?.length > 0 && (
                        <div>
                          <p className="text-xs text-gray-500 mb-1">단어 목록</p>
                          <div className="space-y-1">
                            {q.vocabulary_items.map((v, vi) => (
                              <div key={vi} className="flex gap-2">
                                <Input value={v.word} className="text-sm h-8" onChange={(e) => {
                                  const updated = [...q.vocabulary_items];
                                  updated[vi].word = e.target.value;
                                  setQuestions(prev => prev.map((pq, pi) => pi === idx ? {...pq, vocabulary_items: updated} : pq));
                                }} />
                                <Input value={v.meaning} className="text-sm h-8" onChange={(e) => {
                                  const updated = [...q.vocabulary_items];
                                  updated[vi].meaning = e.target.value;
                                  setQuestions(prev => prev.map((pq, pi) => pi === idx ? {...pq, vocabulary_items: updated} : pq));
                                }} />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-xs text-slate-700 font-semibold mb-1">정답</p>
                          <Input
                            value={q.correct_answer}
                            onChange={(e) => updateQuestion(idx, "correct_answer", e.target.value)}
                            className="text-sm h-8 bg-white border-slate-300 text-slate-900 font-bold"
                          />
                        </div>
                      </div>

                      {q.question_type !== "vocabulary" && (
                        <div>
                          <p className="text-xs text-slate-700 font-semibold mb-1">해설</p>
                          <Input
                            placeholder="정답 해설 (자동 생성 또는 직접 입력)"
                            value={q.explanation || ""}
                            onChange={(e) => updateQuestion(idx, "explanation", e.target.value)}
                            className="text-sm h-8 bg-white border-slate-300 text-slate-900"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              ))}
            </div>

            <Button
              onClick={handleSave}
              disabled={saving}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white gap-2"
            >
              {saving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> 저장 중...</>
              ) : (
                <><CheckCircle className="w-4 h-4" /> {questions.length}개 문제 전체 저장</>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
