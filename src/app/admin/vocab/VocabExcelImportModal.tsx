"use client";

import { useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Upload,
  X,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Download,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";

export interface ExistingWord {
  id?: string;
  word: string;
  meaning: string;
}

interface ParsedWordItem {
  id: string; // 임시 고유키
  word: string;
  meaning: string;
  isDuplicate: boolean;
}

interface VocabExcelImportModalProps {
  testId: string;
  testTitle?: string;
  existingWords?: ExistingWord[];
  onSuccess?: (addedWords: any[]) => void;
  variant?: "button" | "icon";
  buttonText?: string;
  className?: string;
}

export function VocabExcelImportModal({
  testId,
  testTitle,
  existingWords = [],
  onSuccess,
  variant = "button",
  buttonText = "엑셀로 단어 추가",
  className = "",
}: VocabExcelImportModalProps) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rawRows, setRawRows] = useState<{ word: string; meaning: string }[]>([]);
  const [hasHeader, setHasHeader] = useState(false);
  const [headerRowDetected, setHeaderRowDetected] = useState(false);
  const [overwriteDuplicates, setOverwriteDuplicates] = useState(false);
  const [previewFilter, setPreviewFilter] = useState<"all" | "new" | "duplicate">("all");
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<ParsedWordItem[]>([]);

  // 기존 단어 소문자 Set
  const existingSet = useMemo(() => {
    return new Set(existingWords.map((w) => w.word.trim().toLowerCase()));
  }, [existingWords]);

  // 헤더 감지 헬퍼
  const isLikelyHeader = (word: string, meaning: string) => {
    const w = word.trim().toLowerCase();
    const m = meaning.trim().toLowerCase();
    const wordHeaders = ["단어", "word", "words", "영단어", "vocabulary", "단어(영어)"];
    const meaningHeaders = ["뜻", "meaning", "meanings", "의미", "해석", "한국어", "뜻(한국어)"];
    return wordHeaders.includes(w) || meaningHeaders.includes(m);
  };

  // 행 데이터를 아이템으로 변환
  const processRows = (
    rows: { word: string; meaning: string }[],
    skipHeader: boolean
  ) => {
    const targetRows = skipHeader ? rows.slice(1) : rows;
    const seen = new Set<string>();
    const result: ParsedWordItem[] = [];

    targetRows.forEach((r, idx) => {
      const w = r.word.trim();
      const m = r.meaning.trim();
      if (!w || !m) return;

      const lower = w.toLowerCase();
      // 파일 내 첫 번째 등장만 처리
      if (seen.has(lower)) return;
      seen.add(lower);

      const isDup = existingSet.has(lower);
      result.push({
        id: `${idx}-${w}`,
        word: w,
        meaning: m,
        isDuplicate: isDup,
      });
    });

    return result;
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });

      if (!rows || rows.length === 0) {
        toast.error("파일에 데이터가 없습니다.");
        return;
      }

      const extracted = rows
        .map((r) => ({
          word: String(r?.[0] ?? "").trim(),
          meaning: String(r?.[1] ?? "").trim(),
        }))
        .filter((r) => r.word || r.meaning);

      if (extracted.length === 0) {
        toast.error("유효한 단어/뜻 데이터가 없습니다.");
        return;
      }

      // 1행 헤더 여부 감지
      const firstRow = extracted[0];
      const isHeader = isLikelyHeader(firstRow.word, firstRow.meaning);
      setHeaderRowDetected(isHeader);
      setHasHeader(isHeader);
      setRawRows(extracted);
      setFileName(file.name);

      const processed = processRows(extracted, isHeader);
      setItems(processed);
      toast.success(`${processed.length}개 단어 불러옴`);
    } catch (err) {
      console.error(err);
      toast.error("파일 파싱 중 오류가 발생했습니다.");
    } finally {
      e.target.value = "";
    }
  };

  // 헤더 체크박스 변경 시 재계산
  const handleToggleHeader = (checked: boolean) => {
    setHasHeader(checked);
    setItems(processRows(rawRows, checked));
  };

  // 단일 항목 미리보기에서 제거
  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  // 통계 계산
  const duplicateCount = useMemo(() => items.filter((it) => it.isDuplicate).length, [items]);
  const newCount = useMemo(() => items.filter((it) => !it.isDuplicate).length, [items]);

  // 필터링된 목록
  const filteredItems = useMemo(() => {
    if (previewFilter === "new") return items.filter((it) => !it.isDuplicate);
    if (previewFilter === "duplicate") return items.filter((it) => it.isDuplicate);
    return items;
  }, [items, previewFilter]);

  // 템플릿 다운로드
  const downloadTemplate = () => {
    const header = ["단어", "뜻"];
    const examples = [
      ["apple", "사과"],
      ["banana", "바나나"],
      ["challenge", "도전"],
    ];
    const ws = XLSX.utils.aoa_to_sheet([header, ...examples]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "단어목록");
    XLSX.writeFile(wb, "단어추가_템플릿.xlsx");
  };

  // 일괄 추가 제출
  const handleSubmit = async () => {
    if (items.length === 0) {
      toast.error("추가할 단어가 없습니다.");
      return;
    }

    // 전송할 단어 필터링
    const targetItems = overwriteDuplicates
      ? items
      : items.filter((it) => !it.isDuplicate);

    if (targetItems.length === 0) {
      toast.error("추가할 수 있는 신규 단어가 없습니다. (모두 이미 등록된 단어입니다)");
      return;
    }

    setSaving(true);
    const toastId = toast.loading("단어 추가 중...");

    try {
      const payload = {
        words: targetItems.map((it) => ({ word: it.word, meaning: it.meaning })),
        overwriteDuplicates,
      };

      const res = await fetch(`/api/admin/vocab-tests/${testId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "단어 추가 실패");

      let message = `단어 ${data.addedCount ?? 0}개 추가 완료!`;
      if (data.updatedCount > 0) {
        message += ` (${data.updatedCount}개 수정)`;
      }
      if (data.skippedCount > 0 && !overwriteDuplicates) {
        message += ` (${data.skippedCount}개 중복 건너뜀)`;
      }

      toast.success(message, { id: toastId, duration: 4000 });
      setOpen(false);
      resetState();

      if (onSuccess && data.insertedWords) {
        onSuccess(data.insertedWords);
      }
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "오류가 발생했습니다.", { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  const resetState = () => {
    setFileName("");
    setRawRows([]);
    setItems([]);
    setHasHeader(false);
    setHeaderRowDetected(false);
    setOverwriteDuplicates(false);
    setPreviewFilter("all");
  };

  const closeModal = () => {
    setOpen(false);
    resetState();
  };

  return (
    <>
      {variant === "icon" ? (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen(true);
          }}
          className={`p-1.5 rounded-lg text-gray-300 hover:text-emerald-600 hover:bg-emerald-50 transition-colors ${className}`}
          title="엑셀로 단어 추가"
        >
          <FileSpreadsheet className="w-4 h-4" />
        </button>
      ) : (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen(true);
          }}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors ${className}`}
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
          {buttonText}
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* 헤더 */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-800 text-base">엑셀로 단어 추가</h3>
                  {testTitle && (
                    <p className="text-xs text-gray-500 font-medium">{testTitle}</p>
                  )}
                </div>
              </div>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 본문 (스크롤) */}
            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* 파일 업로드 드롭존 */}
              <div
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-emerald-300 rounded-xl p-5 text-center cursor-pointer hover:bg-emerald-50/50 transition-colors bg-white group"
              >
                {fileName ? (
                  <div className="flex flex-col items-center gap-1.5">
                    <CheckCircle className="w-8 h-8 text-emerald-500" />
                    <p className="text-sm font-semibold text-gray-800">{fileName}</p>
                    <p className="text-xs text-emerald-600 font-medium">
                      {items.length}개 단어 파싱됨 · 클릭하여 다른 파일 선택
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-full group-hover:scale-105 transition-transform">
                      <Upload className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-gray-700">
                      Excel / CSV 파일 업로드
                    </p>
                    <p className="text-xs text-gray-400">
                      .xlsx, .xls, .csv 파일을 선택하세요
                    </p>
                  </div>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                  onChange={handleFile}
                />
              </div>

              {/* 안내 및 템플릿 다운로드 */}
              <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-600">
                <span>형식: <strong>A열=단어</strong>, <strong>B열=뜻</strong></span>
                <button
                  type="button"
                  onClick={downloadTemplate}
                  className="flex items-center gap-1 text-emerald-600 hover:text-emerald-700 font-semibold hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  템플릿 다운로드
                </button>
              </div>

              {/* 파싱 옵션 및 미리보기 영역 */}
              {items.length > 0 && (
                <div className="space-y-3 pt-2">
                  {/* 옵션 바 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                    <label className="flex items-center gap-1.5 cursor-pointer text-gray-700 select-none font-medium">
                      <input
                        type="checkbox"
                        checked={hasHeader}
                        onChange={(e) => handleToggleHeader(e.target.checked)}
                        className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      첫 행을 제목(헤더)으로 제외
                      {headerRowDetected && (
                        <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1 py-0.5 rounded font-normal">
                          (헤더 감지됨)
                        </span>
                      )}
                    </label>

                    {duplicateCount > 0 && (
                      <label className="flex items-center gap-1.5 cursor-pointer text-amber-700 select-none font-medium">
                        <input
                          type="checkbox"
                          checked={overwriteDuplicates}
                          onChange={(e) => setOverwriteDuplicates(e.target.checked)}
                          className="rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                        />
                        중복 단어의 뜻 덮어쓰기
                      </label>
                    )}
                  </div>

                  {/* 뱃지 및 필터 */}
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-gray-500 font-medium">단어 목록:</span>
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-semibold">
                        총 {items.length}개
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                        신규 {newCount}개
                      </span>
                      {duplicateCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3" />
                          기존 중복 {duplicateCount}개
                        </span>
                      )}
                    </div>

                    <div className="flex gap-1 border border-gray-200 rounded-md p-0.5 bg-white">
                      <button
                        type="button"
                        onClick={() => setPreviewFilter("all")}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                          previewFilter === "all"
                            ? "bg-gray-800 text-white"
                            : "text-gray-500 hover:text-gray-800"
                        }`}
                      >
                        전체
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewFilter("new")}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                          previewFilter === "new"
                            ? "bg-emerald-600 text-white"
                            : "text-gray-500 hover:text-emerald-700"
                        }`}
                      >
                        신규 ({newCount})
                      </button>
                      {duplicateCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setPreviewFilter("duplicate")}
                          className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                            previewFilter === "duplicate"
                              ? "bg-amber-600 text-white"
                              : "text-gray-500 hover:text-amber-700"
                          }`}
                        >
                          중복 ({duplicateCount})
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 미리보기 테이블 */}
                  <div className="max-h-52 overflow-y-auto border border-gray-200 rounded-xl bg-white shadow-inner">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-gray-50 text-gray-500 sticky top-0 border-b border-gray-200">
                        <tr>
                          <th className="px-3 py-2 w-10 text-center font-medium">#</th>
                          <th className="px-3 py-2 font-medium">단어</th>
                          <th className="px-3 py-2 font-medium">뜻</th>
                          <th className="px-3 py-2 w-24 text-center font-medium">상태</th>
                          <th className="px-2 py-2 w-8 text-center font-medium"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredItems.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-gray-400">
                              조건에 해당하는 단어가 없습니다.
                            </td>
                          </tr>
                        ) : (
                          filteredItems.map((item, idx) => (
                            <tr
                              key={item.id}
                              className={`hover:bg-gray-50/80 transition-colors ${
                                item.isDuplicate ? "bg-amber-50/40" : ""
                              }`}
                            >
                              <td className="px-3 py-2 text-center text-gray-400 text-[11px]">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2 font-semibold text-gray-800">
                                {item.word}
                              </td>
                              <td className="px-3 py-2 text-gray-600">
                                {item.meaning}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {item.isDuplicate ? (
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium ${
                                      overwriteDuplicates
                                        ? "bg-amber-100 text-amber-700"
                                        : "bg-gray-100 text-gray-500"
                                    }`}
                                  >
                                    {overwriteDuplicates ? "덮어쓰기" : "제외(중복)"}
                                  </span>
                                ) : (
                                  <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-700">
                                    신규
                                  </span>
                                )}
                              </td>
                              <td className="px-2 py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.id)}
                                  className="text-gray-300 hover:text-red-500 p-0.5 rounded transition-colors"
                                  title="목록에서 제거"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* 모달 하단 푸터 버튼 */}
            <div className="flex items-center justify-end gap-2 px-6 py-4 bg-gray-50 border-t border-gray-100">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-100 transition-colors"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving || items.length === 0 || (!overwriteDuplicates && newCount === 0)}
                className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    추가 중...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    {overwriteDuplicates
                      ? `${items.length}개 단어 저장 (덮어쓰기 포함)`
                      : `${newCount}개 단어 추가하기`}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
