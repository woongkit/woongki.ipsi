"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import toast from "react-hot-toast";
import { Sparkles, Loader2 } from "lucide-react";

export function GenerateExplanationsButton({ examId, missingCount }: { examId: string; missingCount: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  if (missingCount === 0) return null;

  const handleGenerate = async () => {
    setLoading(true);
    const toastId = toast.loading(`AI가 해설 ${missingCount}개를 생성 중입니다...`);
    try {
      const res = await fetch(`/api/admin/exams/${examId}/generate-explanations`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "오류");
      toast.success(`해설 ${data.count}개 자동 생성 완료!`, { id: toastId });
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "오류가 발생했습니다.", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      onClick={handleGenerate}
      disabled={loading}
      variant="outline"
      size="sm"
      className="gap-2 border-purple-300 text-purple-700 bg-purple-50 hover:bg-purple-100 font-semibold shadow-sm"
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-purple-600" />}
      해설 없는 문제 AI 자동 생성 ({missingCount}개)
    </Button>
  );
}
