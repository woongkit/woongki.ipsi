"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FileText, Users, ChevronDown, ChevronUp } from "lucide-react";

function gradeColor(pct: number) {
  if (pct >= 90) return "text-green-600 bg-green-50";
  if (pct >= 80) return "text-blue-600 bg-blue-50";
  if (pct >= 70) return "text-yellow-600 bg-yellow-50";
  if (pct >= 60) return "text-orange-600 bg-orange-50";
  return "text-red-600 bg-red-50";
}

export function HomeworkOverviewList({
  list,
  students,
}: {
  list: any[];
  students: { id: string; name: string; class_name: string | null }[];
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {list.map((hw: any) => {
        const isOpen = openId === hw.id;

        // 제출자 student_id 목록
        const submittedIds = new Set(
          hw.subs.map((s: any) => s.students?.id || s.student_id).filter(Boolean)
        );
        const submittedNames = new Set(
          hw.subs.map((s: any) => s.student_name).filter(Boolean)
        );

        // 미제출자: 전체 학생 중 제출 안 한 사람
        const nonSubmitters = students.filter(
          (st) => !submittedIds.has(st.id) && !submittedNames.has(st.name)
        );

        return (
          <div key={hw.id} className="bg-white rounded-xl border border-slate-200 hover:shadow-md transition-shadow">
            <div className="px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-bold text-slate-900 text-base">{hw.title}</h2>
                    {hw.is_active && (
                      <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">진행 중</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {hw.exam_date && new Date(hw.exam_date).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
                    {hw.minQ !== null && <span className="ml-2">{hw.minQ}번 ~ {hw.maxQ}번 ({hw.qNums.length}문제)</span>}
                  </p>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-center">
                    <p className="text-xs text-slate-500 font-medium">제출</p>
                    <p className="font-black text-slate-900 text-sm">{hw.subs.length}명</p>
                  </div>
                  {hw.avgCorrect !== null && (
                    <>
                      <div className="text-center">
                        <p className="text-xs text-slate-500 font-medium">평균</p>
                        <p className="font-black text-sm text-slate-900">{hw.avgCorrect}/{hw.totalQ}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-slate-500 font-medium">최고</p>
                        <p className="font-black text-emerald-600 text-sm">{hw.bestCorrect}/{hw.totalQ}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-slate-500 font-medium">최저</p>
                        <p className="font-black text-rose-600 text-sm">{hw.worstCorrect}/{hw.totalQ}</p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="flex gap-2 mt-3">
                <Link href={`/admin/homework/${hw.id}/results`}>
                  <Button variant="outline" size="sm" className="gap-1 text-xs border-slate-300 text-slate-800 hover:bg-slate-100 font-semibold">
                    <Users className="w-3 h-3" /> 제출 현황
                  </Button>
                </Link>
                <Link href={`/admin/homework/${hw.id}/answer-sheet`}>
                  <Button variant="outline" size="sm" className="gap-1 text-xs border-slate-300 text-slate-800 hover:bg-slate-100 font-semibold">
                    <FileText className="w-3 h-3" /> 답지
                  </Button>
                </Link>
                <button
                  onClick={() => setOpenId(isOpen ? null : hw.id)}
                  className="ml-auto flex items-center gap-1 text-xs text-slate-700 font-semibold hover:text-slate-900 px-2 py-1 rounded border border-slate-300 hover:bg-slate-50"
                >
                  {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  제출 현황 보기
                </button>
              </div>
            </div>

            {isOpen && (
              <div className="border-t border-slate-200 px-5 py-4 bg-slate-50 rounded-b-xl space-y-3">
                {/* 제출자 */}
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">
                    ✅ 제출 ({hw.subs.length}명)
                  </p>
                  {hw.subs.length === 0 ? (
                    <p className="text-xs text-slate-500 font-medium">없음</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {hw.subs.map((s: any, i: number) => {
                        const name = s.students?.name || s.student_name || "?";
                        return (
                          <span key={i} className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${gradeColor(s.percentage)}`}>
                            {name} {s.correct}/{hw.totalQ}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 미제출자 */}
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">
                    ❌ 미제출 ({nonSubmitters.length}명)
                  </p>
                  {nonSubmitters.length === 0 ? (
                    <p className="text-xs text-slate-500 font-medium">전원 제출 완료</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {nonSubmitters.map((st) => (
                        <span key={st.id} className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800">
                          {st.name}
                          {st.class_name && <span className="text-slate-600 font-normal"> · {st.class_name}</span>}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
