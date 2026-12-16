"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Upload, Plus, FileText, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";

export function CreateVocabForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [testDate, setTestDate] = useState("");
  const [words, setWords] = useState<{ word: string; meaning: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [parsingPdf, setParsingPdf] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });
      const parsed = rows
        .map((r: string[]) => ({ word: String(r[0] || "").trim(), meaning: String(r[1] || "").trim() }))
        .filter((w) => w.word && w.meaning)
        .sort((a, b) => a.word.localeCompare(b.word, "en", { sensitivity: "base" }));
      setWords(parsed);
      toast.success(`${parsed.length}개 단어 불러옴`);
    } catch {
      toast.error("파일 파싱 오류");
    }
    e.target.value = "";
  };

  const handlePdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingPdf(true);
    const toastId = toast.loading("PDF 분석 중...");
    try {
      const formData = new FormData();
      formData.append("pdf", file);
      const res = await fetch("/api/parse-vocab-pdf", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "분석 실패");
      setWords(data.words || []);
      toast.success(`${data.words?.length || 0}개 단어 추출됨`, { id: toastId });
    } catch (err: any) {
      toast.error(err.message, { id: toastId });
    } finally {
      setParsingPdf(false);
    }
    e.target.value = "";
  };

  const handleSave = async () => {
    if (!title.trim()) { toast.error("제목을 입력해주세요."); return; }
    if (words.length === 0) { toast.error("단어를 먼저 업로드해주세요."); return; }
    setSaving(true);
    const res = await fetch("/api/admin/vocab-tests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), test_date: testDate || null, words }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { toast.error(data.error); return; }
    toast.success("단어시험 생성 완료");
    setOpen(false);
    setTitle(""); setTestDate(""); setWords([]);
    router.refresh();
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
      >
        <Plus className="w-4 h-4" />
        새 단어시험 추가
      </button>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
      <h3 className="font-semibold text-gray-800">새 단어시험 추가</h3>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">회차 이름 *</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 1회 단어시험"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">시험 날짜</label>
          <input
            type="date"
            value={testDate}
            onChange={(e) => setTestDate(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">단어 목록 업로드</label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex-1 flex items-center justify-center gap-2 border border-dashed border-purple-300 rounded-lg px-3 py-3 text-sm text-purple-600 hover:bg-purple-50"
          >
            <Upload className="w-4 h-4" />
            Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => pdfRef.current?.click()}
            disabled={parsingPdf}
            className="flex-1 flex items-center justify-center gap-2 border border-dashed border-orange-300 rounded-lg px-3 py-3 text-sm text-orange-600 hover:bg-orange-50 disabled:opacity-50"
          >
            {parsingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            PDF로 불러오기
          </button>
        </div>
        {words.length > 0 && (
          <p className="text-xs text-purple-600 mt-1.5 font-medium">{words.length}개 단어 로드됨</p>
        )}
        <p className="text-xs text-gray-400 mt-1">Excel: A열=단어, B열=뜻 / PDF: AI가 자동 추출</p>
        <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" onChange={handleFile} className="hidden" />
        <input ref={pdfRef} type="file" accept="application/pdf" onChange={handlePdf} className="hidden" />
      </div>

      {words.length > 0 && (
        <div className="max-h-48 overflow-y-auto border border-gray-100 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 sticky top-0">
              <tr>
                <th className="text-left px-3 py-2 text-gray-500 font-medium">단어</th>
                <th className="text-left px-3 py-2 text-gray-500 font-medium">뜻</th>
              </tr>
            </thead>
            <tbody>
              {words.map((w, i) => (
                <tr key={i} className="border-t border-gray-50">
                  <td className="px-3 py-1.5 font-medium text-gray-800">{w.word}</td>
                  <td className="px-3 py-1.5 text-gray-600">{w.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => { setOpen(false); setTitle(""); setTestDate(""); setWords([]); }}
          className="flex-1 border border-gray-300 rounded-lg py-2 text-sm text-gray-600 hover:bg-gray-50"
        >
          취소
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50"
        >
          {saving ? "저장 중..." : "저장"}
        </button>
      </div>
    </div>
  );
}
