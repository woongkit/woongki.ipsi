"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import toast from "react-hot-toast";
import { Trophy } from "lucide-react";
import type { Submission } from "@/types";

export function RankCalculateButton({
  examId,
  submissions,
}: {
  examId: string;
  submissions: Submission[];
}) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const calculateRanks = async () => {
    if (submissions.length === 0) return toast.error("응시한 학생이 없습니다.");

    setLoading(true);
    try {
      // 김웅기 제외 후 점수 내림차순 정렬 및 석차 계산 (동점자 동일 석차)
      const eligible = submissions.filter((s) => s.student_name !== "김웅기");
      const excluded = submissions.filter((s) => s.student_name === "김웅기");
      const sorted = [...eligible].sort((a, b) => b.score - a.score);
      const updates: { id: string; rank: number | null }[] = [];
      let currentRank = 1;

      sorted.forEach((sub, idx) => {
        if (idx > 0 && sub.score < sorted[idx - 1].score) {
          currentRank = idx + 1;
        }
        updates.push({ id: sub.id, rank: currentRank });
      });

      // 김웅기는 석차 null 처리
      excluded.forEach((sub) => updates.push({ id: sub.id, rank: null }));

      // 석차 업데이트
      await Promise.all(
        updates.map(({ id, rank }) =>
          supabase.from("submissions").update({ rank }).eq("id", id)
        )
      );

      toast.success("석차가 계산되었습니다!");
      router.refresh();
    } catch {
      toast.error("오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      onClick={calculateRanks}
      disabled={loading}
      className="gap-2 bg-purple-600 hover:bg-purple-700 text-white"
    >
      <Trophy className="w-4 h-4" />
      {loading ? "계산 중..." : "석차 계산하기"}
    </Button>
  );
}
