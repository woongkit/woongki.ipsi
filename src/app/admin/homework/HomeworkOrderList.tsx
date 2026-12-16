"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronUp, ChevronDown, Edit, FileText, BarChart2 } from "lucide-react";
import { HomeworkLinkButton } from "./HomeworkLinkButton";
import { HomeworkDeleteButton } from "./HomeworkDeleteButton";

export function HomeworkOrderList({ homeworks }: { homeworks: any[] }) {
  const router = useRouter();
  const [list, setList] = useState(homeworks);
  const [saving, setSaving] = useState(false);

  const toggleActive = async (id: string, current: boolean) => {
    await fetch(`/api/admin/homework/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !current }),
    });
    setList(list.map(hw => hw.id === id ? { ...hw, is_active: !current } : hw));
    router.refresh();
  };

  const move = async (idx: number, dir: -1 | 1) => {
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= list.length) return;

    const newList = [...list];
    [newList[idx], newList[newIdx]] = [newList[newIdx], newList[idx]];
    setList(newList);

    setSaving(true);
    await Promise.all(
      newList.map((hw, i) =>
        fetch(`/api/admin/homework/${hw.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sort_order: i }),
        })
      )
    );
    setSaving(false);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {saving && (
        <p className="text-xs text-slate-500 font-medium text-center">순서 저장 중...</p>
      )}
      {list.map((hw, idx) => (
        <Card key={hw.id} className="bg-white border-slate-200 hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-start gap-2">
              {/* 순서 버튼 */}
              <div className="flex flex-col gap-0.5 pt-0.5">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-slate-600 hover:text-slate-900"
                  disabled={idx === 0 || saving}
                  onClick={() => move(idx, -1)}
                >
                  <ChevronUp className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-slate-600 hover:text-slate-900"
                  disabled={idx === list.length - 1 || saving}
                  onClick={() => move(idx, 1)}
                >
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </div>
              <div>
                <CardTitle className="text-base font-bold text-slate-900">{hw.title}</CardTitle>
                {hw.exam_date && (
                  <p className="text-sm text-slate-600 font-medium mt-1">
                    {new Date(hw.exam_date).toLocaleDateString("ko-KR", {
                      year: "numeric", month: "long", day: "numeric",
                    })}
                  </p>
                )}
                {hw.description && (
                  <p className="text-sm text-slate-500 mt-1">{hw.description}</p>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/homework/${hw.id}`}>
                <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-800 hover:bg-slate-100 font-semibold">
                  <Edit className="w-3 h-3" /> 문제 편집
                </Button>
              </Link>
              <Link href={`/admin/homework/${hw.id}/results`}>
                <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-800 hover:bg-slate-100 font-semibold">
                  <BarChart2 className="w-3 h-3" /> 제출 현황
                </Button>
              </Link>
              <Link href={`/admin/homework/${hw.id}/answer-sheet`}>
                <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-800 hover:bg-slate-100 font-semibold">
                  <FileText className="w-3 h-3" /> 답지
                </Button>
              </Link>
              <HomeworkLinkButton id={hw.id} />
              <button
                onClick={() => toggleActive(hw.id, hw.is_active)}
                className={`text-xs font-bold px-3 py-1.5 rounded-md border transition-colors ${
                  hw.is_active
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-red-50 hover:border-red-300 hover:text-red-600"
                    : "bg-slate-100 border-slate-300 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700"
                }`}
              >
                {hw.is_active ? "✓ 활성" : "비활성"}
              </button>
              <HomeworkDeleteButton id={hw.id} title={hw.title} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
