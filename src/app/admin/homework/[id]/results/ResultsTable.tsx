"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

function grade(pct: number) {
  if (pct >= 90) return { label: "A", color: "text-green-600" };
  if (pct >= 80) return { label: "B", color: "text-blue-600" };
  if (pct >= 70) return { label: "C", color: "text-yellow-600" };
  if (pct >= 60) return { label: "D", color: "text-orange-600" };
  return { label: "F", color: "text-red-600" };
}

export function ResultsTable({ subs }: { subs: any[] }) {
  const router = useRouter();
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`${name}님의 제출 기록을 삭제하시겠습니까?\n삭제 후 다시 제출할 수 있습니다.`)) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/submissions/${id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) throw new Error("삭제 실패");
      toast.success(`${name}님 제출 기록 삭제 완료`);
      router.refresh();
    } catch {
      toast.error("삭제 중 오류가 발생했습니다.");
    } finally {
      setDeletingId(null);
    }
  };

  const sorted = [...subs].sort((a, b) =>
    sortDir === "desc" ? b.score - a.score : a.score - b.score
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-slate-100/80 border-b border-slate-200">
          <tr>
            <th className="px-4 py-3 text-left text-slate-700 font-bold">학생</th>
            <th className="px-4 py-3 text-left text-slate-700 font-bold">반</th>
            <th className="px-4 py-3 text-center text-slate-700 font-bold">
              <button
                onClick={() => setSortDir(sortDir === "desc" ? "asc" : "desc")}
                className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors"
              >
                점수
                {sortDir === "desc" ? <ArrowDown className="w-3.5 h-3.5" /> : <ArrowUp className="w-3.5 h-3.5" />}
              </button>
            </th>
            <th className="px-4 py-3 text-center text-slate-700 font-bold">등급</th>
            <th className="px-4 py-3 text-center text-slate-700 font-bold">제출 시각</th>
            <th className="px-4 py-3 text-center text-slate-700 font-bold">상세</th>
            <th className="px-4 py-3 text-center text-slate-700 font-bold">삭제</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((s: any, idx: number) => {
            const st = s.students as any;
            const name = st?.name || s.student_name || "-";
            const cls = st?.class_name || "-";
            const g = grade(s.percentage);
            return (
              <tr key={s.id} className={`border-t border-slate-100 ${idx % 2 === 0 ? "bg-white" : "bg-slate-50/50"}`}>
                <td className="px-4 py-3 font-bold text-slate-900">{name}</td>
                <td className="px-4 py-3 text-slate-600 font-medium">{cls}</td>
                <td className="px-4 py-3 text-center">
                  <span className="font-black text-slate-900">{s.score}</span>
                  <span className="text-slate-500 font-medium text-xs">/{s.total_points}</span>
                  <span className="ml-1 text-slate-600 font-bold text-xs">({s.percentage}%)</span>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className={`font-black text-base ${g.color}`}>{g.label}</span>
                </td>
                <td className="px-4 py-3 text-center text-slate-600 font-medium text-xs">
                  {new Date(s.submitted_at).toLocaleString("ko-KR", {
                    month: "short", day: "numeric",
                    hour: "2-digit", minute: "2-digit",
                  })}
                </td>
                <td className="px-4 py-3 text-center">
                  <Link href={`/homework-result/${s.id}`} target="_blank">
                    <Button variant="outline" size="sm" className="text-xs h-7 border-slate-300 text-slate-800 hover:bg-slate-100 font-semibold">보기</Button>
                  </Link>
                </td>
                <td className="px-4 py-3 text-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-7 text-red-500 hover:text-red-700 hover:bg-red-50"
                    disabled={deletingId === s.id}
                    onClick={() => handleDelete(s.id, name)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
