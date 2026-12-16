"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import type { Exam } from "@/types";

export function ExamToggleButtons({ exam }: { exam: Exam }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const deleteExam = async () => {
    if (!confirm(`"${exam.title}" 시험을 삭제하시겠습니까?\n문제, 제출 답안 등 모든 데이터가 삭제됩니다.`)) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("시험이 삭제되었습니다.");
      router.refresh();
    } catch {
      toast.error("삭제 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const toggleActive = async () => {
    setLoading(true);
    try {
      if (!exam.is_active) {
        // 다른 일반 시험만 비활성화 (과제는 독립적으로 관리)
        await supabase.from("exams").update({ is_active: false }).neq("id", exam.id).neq("type", "homework");
      }
      await supabase.from("exams").update({ is_active: !exam.is_active }).eq("id", exam.id);
      toast.success(exam.is_active ? "시험을 마감했습니다." : "시험을 활성화했습니다.");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const togglePublish = async () => {
    setLoading(true);
    try {
      await supabase.from("exams").update({ is_published: !exam.is_published }).eq("id", exam.id);
      toast.success(exam.is_published ? "결과를 비공개로 변경했습니다." : "결과를 공개했습니다!");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const clearSubmissions = async () => {
    const confirmed = window.confirm(
      `"${exam.title}" 시험의 학생 전체 제출 답안을 삭제하시겠습니까?\n\n` +
      `⚠️ 주의:\n` +
      `• 제출된 모든 학생의 답안, 채점 결과, 석차 데이터가 완전히 삭제됩니다.\n` +
      `• 시험 문제 및 배점은 그대로 유지됩니다.\n` +
      `• 이 작업은 되돌릴 수 없습니다.`
    );
    if (!confirmed) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}/submissions`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data.deletedCount === 0) {
        toast.success("제출된 답안이 없습니다.");
      } else {
        toast.success(`학생 제출 답안 ${data.deletedCount}건이 삭제되었습니다.`);
      }
      router.refresh();
    } catch {
      toast.error("답안 삭제 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        variant={exam.is_active ? "destructive" : "outline"}
        size="sm"
        onClick={toggleActive}
        disabled={loading}
      >
        {exam.is_active ? "시험 마감" : "시험 활성화"}
      </Button>
      <Button
        variant={exam.is_published ? "destructive" : "outline"}
        size="sm"
        onClick={togglePublish}
        disabled={loading}
        className={!exam.is_published ? "border-blue-300 text-blue-600 hover:bg-blue-50" : ""}
      >
        {exam.is_published ? "결과 비공개" : "결과 공개"}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={clearSubmissions}
        disabled={loading}
        className="border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800 font-medium"
      >
        답안 전체 삭제
      </Button>
      <Button
        variant="destructive"
        size="sm"
        onClick={deleteExam}
        disabled={loading}
      >
        삭제
      </Button>
    </>
  );
}
