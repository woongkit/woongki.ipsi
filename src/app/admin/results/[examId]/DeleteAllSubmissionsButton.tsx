"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import toast from "react-hot-toast";

interface DeleteAllSubmissionsButtonProps {
  examId: string;
  examTitle: string;
  submissionCount: number;
}

export function DeleteAllSubmissionsButton({
  examId,
  examTitle,
  submissionCount,
}: DeleteAllSubmissionsButtonProps) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleDeleteAll = async () => {
    if (submissionCount === 0) {
      toast.error("삭제할 제출 답안이 없습니다.");
      return;
    }

    const confirmed = window.confirm(
      `"${examTitle}" 시험의 모든 학생 제출 답안(${submissionCount}건)을 삭제하시겠습니까?\n\n` +
      `⚠️ 주의:\n` +
      `• 제출된 모든 학생의 답안, 채점 결과, 석차 데이터가 완전히 삭제됩니다.\n` +
      `• 시험 문제 및 배점은 그대로 유지됩니다.\n` +
      `• 이 작업은 되돌릴 수 없습니다.`
    );
    if (!confirmed) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/admin/exams/${examId}/submissions`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      toast.success(`학생 제출 답안 ${data.deletedCount ?? submissionCount}건이 삭제되었습니다.`);
      router.refresh();
    } catch {
      toast.error("답안 삭제 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleDeleteAll}
      disabled={loading || submissionCount === 0}
      className="border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800 font-semibold gap-1.5"
    >
      <Trash2 className="w-4 h-4 text-amber-600" />
      <span>제출 답안 전체 삭제 ({submissionCount})</span>
    </Button>
  );
}
