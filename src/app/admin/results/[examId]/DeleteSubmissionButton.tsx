"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

export function DeleteSubmissionButton({ submissionId, studentName }: { submissionId: string; studentName: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    if (!confirm(`${studentName}의 제출 답안을 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)) return;
    setLoading(true);
    const res = await fetch(`/api/admin/submissions/${submissionId}`, { method: "DELETE" });
    setLoading(false);
    if (res.ok) router.refresh();
    else alert("삭제 실패");
  };

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="p-1.5 rounded hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors disabled:opacity-50"
      title="제출 삭제"
    >
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  );
}
