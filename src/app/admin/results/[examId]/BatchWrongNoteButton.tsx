"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileArchive, Printer, Loader2 } from "lucide-react";
import { downloadWrongNotesZip, openCombinedPrintWindow } from "@/lib/wrongNoteGenerator";

export function BatchWrongNoteButton({
  examId,
  examTitle,
  submissionCount,
}: {
  examId: string;
  examTitle: string;
  submissionCount: number;
}) {
  const [zipLoading, setZipLoading] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number } | null>(null);
  const [printLoading, setPrintLoading] = useState(false);

  const handleZipDownload = async () => {
    if (submissionCount === 0) {
      alert("응시한 학생이 없습니다.");
      return;
    }
    setZipLoading(true);
    setZipProgress({ current: 0, total: submissionCount });
    try {
      const res = await fetch(`/api/admin/wrongnote?examId=${examId}&studentId=all`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "오답 데이터를 불러오지 못했습니다.");
      }
      const data = await res.json();
      const studentsData = data.students || [];
      const safeExamTitle = (examTitle || "시험").replace(/[/\\?%*:|"<>]/g, "_");
      await downloadWrongNotesZip(
        studentsData,
        `${safeExamTitle}_개인별_오답노트`,
        (current, total) => setZipProgress({ current, total })
      );
    } catch (e: any) {
      alert(e.message || "오류가 발생했습니다.");
    } finally {
      setZipLoading(false);
      setZipProgress(null);
    }
  };

  const handleBatchPrint = async () => {
    if (submissionCount === 0) {
      alert("응시한 학생이 없습니다.");
      return;
    }
    setPrintLoading(true);
    try {
      const res = await fetch(`/api/admin/wrongnote?examId=${examId}&studentId=all`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "오답 데이터를 불러오지 못했습니다.");
      }
      const data = await res.json();
      const studentsData = data.students || [];
      openCombinedPrintWindow(studentsData, `${examTitle} - 전체 학생 맞춤 오답노트`);
    } catch (e: any) {
      alert(e.message || "오류가 발생했습니다.");
    } finally {
      setPrintLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        onClick={handleZipDownload}
        disabled={zipLoading || submissionCount === 0}
        size="sm"
        className="bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-bold text-xs gap-1.5 shadow-sm"
      >
        {zipLoading ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>
              오답노트 압축 중 ({zipProgress?.current}/{zipProgress?.total})
            </span>
          </>
        ) : (
          <>
            <FileArchive className="w-3.5 h-3.5" />
            <span>오답노트 전체 (ZIP)</span>
          </>
        )}
      </Button>

      <Button
        onClick={handleBatchPrint}
        disabled={printLoading || submissionCount === 0}
        variant="outline"
        size="sm"
        className="border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-xs gap-1.5"
      >
        {printLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Printer className="w-3.5 h-3.5" />
        )}
        <span>오답노트 일괄 인쇄</span>
      </Button>
    </div>
  );
}
