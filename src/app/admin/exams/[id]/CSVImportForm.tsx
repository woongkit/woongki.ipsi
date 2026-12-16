"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileSpreadsheet, X, Upload, CheckCircle, AlertCircle, SkipForward, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";
import type { Question } from "@/types";

interface ParsedRow {
  identifier: string;
  answers: Record<string, string>; // question_number → answer
}

interface ImportResult {
  identifier: string;
  status: "success" | "skipped" | "not_found";
  message?: string;
}

export function CSVImportForm({
  examId,
  questions,
}: {
  examId: string;
  questions: Question[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [saving, setSaving] = useState(false);
  const [results, setResults] = useState<ImportResult[] | null>(null);

  const qNums = questions.map((q) => q.question_number).sort((a, b) => a - b);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResults(null);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const buffer = ev.target?.result as ArrayBuffer;
        let wb: XLSX.WorkBook;

        if (file.name.toLowerCase().endsWith(".csv")) {
          // 한글 깨짐 방지: UTF-8 우선 디코딩, 실패 시 EUC-KR(CP949) 폴백
          let text: string;
          try {
            text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
          } catch {
            text = new TextDecoder("euc-kr").decode(buffer);
          }
          wb = XLSX.read(text.replace(/^\uFEFF/, ""), { type: "string", raw: true });
        } else {
          wb = XLSX.read(buffer, { type: "array" });
        }

        const ws = wb.Sheets[wb.SheetNames[0]];
        const raw = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });

        if (raw.length < 2) { toast.error("데이터가 없습니다."); return; }

        // 헤더 행: 첫 번째 셀은 학생 이름(또는 코드), 나머지는 문항 번호
        const headerRow = raw[0].map((c: any) => String(c ?? "").trim());
        const questionCols = headerRow.slice(1).map((col) => col.replace(/번$/, "").trim()); // ["1","2","3"...]

        const parsed: ParsedRow[] = [];
        for (let i = 1; i < raw.length; i++) {
          const row = raw[i] as any[];
          const identifier = String(row[0] ?? "").normalize("NFC").trim();
          if (!identifier) continue;
          const answers: Record<string, string> = {};
          questionCols.forEach((qNum, idx) => {
            const val = String(row[idx + 1] ?? "").trim();
            if (qNum) answers[qNum] = val;
          });
          parsed.push({ identifier, answers });
        }

        setRows(parsed);
        toast.success(`${parsed.length}명 데이터 파싱 완료`);
      } catch {
        toast.error("파일 파싱 오류");
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  };

  const handleImport = async () => {
    if (rows.length === 0) return;
    setSaving(true);
    const toastId = toast.loading("채점 및 등록 중...");
    try {
      const res = await fetch(`/api/admin/exams/${examId}/csv-import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResults(data.results);
      toast.success(
        `완료: ${data.successCount}명 등록, ${data.skippedCount}명 건너뜀, ${data.notFoundCount}명 미확인`,
        { id: toastId, duration: 5000 }
      );
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "오류가 발생했습니다.", { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  const downloadExcelTemplate = () => {
    const header = ["학생이름", ...qNums.map(String)];
    const example = ["홍길동", ...qNums.map(() => "")];
    const ws = XLSX.utils.aoa_to_sheet([header, example]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "답안");
    XLSX.writeFile(wb, `답안입력_템플릿.xlsx`);
  };

  const downloadCsvTemplate = () => {
    const header = ["학생이름", ...qNums.map(String)].join(",");
    const example = ["홍길동", ...qNums.map(() => "")].join(",");
    const csvContent = `\uFEFF${header}\n${example}\n`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "답안입력_템플릿.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!open) {
    return (
      <Button
        onClick={() => setOpen(true)}
        variant="outline"
        className="gap-2 border-teal-300 text-teal-600 hover:bg-teal-50"
      >
        <FileSpreadsheet className="w-4 h-4" /> CSV로 답안 일괄 등록
      </Button>
    );
  }

  return (
    <div className="border border-teal-200 rounded-xl bg-white">
      {/* 헤더 */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-teal-600" />
          <span className="font-semibold text-sm text-gray-800">CSV 답안 일괄 등록</span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => { setOpen(false); setRows([]); setResults(null); }}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <div className="p-4 space-y-4">
        {/* 안내 */}
        <div className="bg-teal-50 border border-teal-100 rounded-lg px-4 py-3 text-xs text-teal-700 space-y-1">
          <p className="font-semibold">CSV / Excel 형식 안내</p>
          <p>• 1행: 헤더 (학생이름, 1, 2, 3, ... 문항번호)</p>
          <p>• 2행~: 학생 이름 (동명이인 구분 시 닉네임·학생코드도 가능), 각 문항 답 (객관식: 1~5, 주관식: 답 텍스트)</p>
          <p>• 빈 칸은 미응답으로 처리됩니다.</p>
          <div className="flex items-center gap-3 mt-1 pt-0.5">
            <button onClick={downloadCsvTemplate} className="underline font-medium hover:text-teal-900">
              CSV 템플릿 다운로드 →
            </button>
            <button onClick={downloadExcelTemplate} className="underline font-medium hover:text-teal-900">
              Excel 템플릿 다운로드 →
            </button>
          </div>
        </div>

        {/* 파일 업로드 */}
        <div
          onClick={() => fileRef.current?.click()}
          className="border-2 border-dashed border-teal-200 rounded-lg p-5 text-center cursor-pointer hover:bg-teal-50 transition-colors"
        >
          {fileName ? (
            <div className="flex flex-col items-center gap-1">
              <CheckCircle className="w-7 h-7 text-green-500" />
              <p className="text-sm font-medium text-gray-700">{fileName}</p>
              <p className="text-xs text-gray-400">{rows.length}명 데이터 로드됨 · 클릭하여 변경</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <Upload className="w-7 h-7 text-teal-300" />
              <p className="text-sm text-gray-600">CSV / Excel 파일 업로드</p>
            </div>
          )}
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFile} />
        </div>

        {/* 미리보기 */}
        {rows.length > 0 && !results && (
          <div className="space-y-2">
            <p className="text-sm font-bold text-slate-900">{rows.length}명 미리보기</p>
            <div className="overflow-x-auto max-h-52 border border-slate-200 rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-slate-100/90 sticky top-0 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 text-left text-slate-700 font-bold">학생 이름</th>
                    {qNums.map((n) => (
                      <th key={n} className="px-2 py-2 text-center text-slate-700 font-bold">{n}번</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      <td className="px-3 py-1.5 font-bold text-slate-900">{row.identifier}</td>
                      {qNums.map((n) => (
                        <td key={n} className="px-2 py-1.5 text-center text-slate-700 font-medium">
                          {row.answers[String(n)] || <span className="text-slate-400">-</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Button
              onClick={handleImport}
              disabled={saving}
              className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold gap-2"
            >
              {saving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> 등록 중...</>
              ) : (
                <><CheckCircle className="w-4 h-4" /> {rows.length}명 채점 및 등록</>
              )}
            </Button>
          </div>
        )}

        {/* 결과 */}
        {results && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-700">등록 결과</p>
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {results.map((r, i) => (
                <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 text-xs">
                  {r.status === "success" && <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />}
                  {r.status === "not_found" && <AlertCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />}
                  {r.status === "skipped" && <SkipForward className="w-3.5 h-3.5 text-yellow-400 flex-shrink-0" />}
                  <span className="font-medium text-gray-700">{r.identifier}</span>
                  <span className="text-gray-400">{r.message}</span>
                  <Badge className={`ml-auto text-xs ${
                    r.status === "success" ? "bg-green-100 text-green-700" :
                    r.status === "not_found" ? "bg-red-100 text-red-600" :
                    "bg-yellow-100 text-yellow-700"
                  }`}>
                    {r.status === "success" ? "등록" : r.status === "not_found" ? "미확인" : "건너뜀"}
                  </Badge>
                </div>
              ))}
            </div>
            <Button
              variant="outline"
              className="w-full text-sm"
              onClick={() => { setRows([]); setResults(null); setFileName(""); }}
            >
              다시 업로드
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
