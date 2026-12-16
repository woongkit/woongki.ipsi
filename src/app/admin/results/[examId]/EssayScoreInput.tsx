"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

export function EssayScoreInput({
  submissionId,
  initialScore,
  maxEssayPoints,
}: {
  submissionId: string;
  initialScore: number;
  maxEssayPoints: number;
}) {
  const [value, setValue] = useState(String(initialScore));
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const handleSave = async () => {
    const score = parseFloat(value);
    if (isNaN(score) || score < 0 || score > maxEssayPoints) {
      return toast.error(`0 ~ ${maxEssayPoints}점 사이로 입력해주세요.`);
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/submissions/${submissionId}/essay-score`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ essay_score: score }),
      });
      if (!res.ok) throw new Error();
      toast.success("저장됐습니다.");
      router.refresh();
    } catch {
      toast.error("저장 실패");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        min={0}
        max={maxEssayPoints}
        step={0.1}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-16 border border-gray-200 rounded px-2 py-1 text-sm text-center focus:outline-none focus:border-purple-400"
      />
      <span className="text-xs text-gray-400">/{maxEssayPoints}</span>
      <button
        onClick={handleSave}
        disabled={saving}
        className="text-xs bg-purple-600 hover:bg-purple-700 text-white px-2 py-1 rounded disabled:opacity-50 transition-colors"
      >
        {saving ? "…" : "저장"}
      </button>
    </div>
  );
}
