"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Trash2, Loader2 } from "lucide-react";
import toast from "react-hot-toast";

export function HomeworkDeleteButton({ id, title }: { id: string; title: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    if (!confirm(`"${title}" 과제를 삭제하시겠습니까?\n문제와 제출 기록이 모두 삭제됩니다.`)) return;
    setLoading(true);
    const res = await fetch(`/api/admin/homework/${id}`, { method: "DELETE" });
    setLoading(false);
    if (res.ok) {
      toast.success("과제가 삭제되었습니다.");
      router.refresh();
    } else {
      toast.error("삭제 실패");
    }
  };

  return (
    <Button variant="outline" size="sm" className="gap-1 text-red-500 border-red-200 hover:bg-red-50" onClick={handleDelete} disabled={loading}>
      {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
      삭제
    </Button>
  );
}
