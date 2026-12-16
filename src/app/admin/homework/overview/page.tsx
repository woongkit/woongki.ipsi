export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BarChart2 } from "lucide-react";
import { HomeworkOverviewList } from "./HomeworkOverviewList";

function gradeColor(pct: number) {
  if (pct >= 90) return "text-green-600 bg-green-50";
  if (pct >= 80) return "text-blue-600 bg-blue-50";
  if (pct >= 70) return "text-yellow-600 bg-yellow-50";
  if (pct >= 60) return "text-orange-600 bg-orange-50";
  return "text-red-600 bg-red-50";
}

export default async function HomeworkOverviewPage() {
  const supabase = await createClient();

  const [{ data: homeworks }, { data: students }] = await Promise.all([
    supabase
      .from("exams")
      .select("*, questions(question_number), submissions(score, total_points, percentage, student_name, student_id, students(id, name, class_name))")
      .eq("type", "homework")
      .order("exam_date", { ascending: false }),
    supabase
      .from("students")
      .select("id, name, class_name")
      .order("name", { ascending: true }),
  ]);

  const list = (homeworks || []).map((hw: any) => {
    const totalQ = (hw.questions || []).length;
    const qNums = (hw.questions || []).map((q: any) => q.question_number);
    const minQ = qNums.length > 0 ? Math.min(...qNums) : null;
    const maxQ = qNums.length > 0 ? Math.max(...qNums) : null;
    // 점수 내림차순 정렬
    const subs = [...(hw.submissions || [])].sort((a: any, b: any) => (b.score ?? 0) - (a.score ?? 0));
    const scores = subs.map((s: any) => Number(s.score) || 0);
    const totalPoints = subs[0]?.total_points || 1;
    const avgScore = scores.length > 0
      ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length
      : null;
    const best = scores.length > 0 ? Math.max(...scores) : null;
    const worst = scores.length > 0 ? Math.min(...scores) : null;
    const toCorrect = (score: number) =>
      totalQ > 0 ? Math.round((score / totalPoints) * totalQ) : score;
    // 함수 대신 미리 계산된 값으로 변환
    const subsWithCorrect = subs.map((s: any) => ({
      ...s,
      correct: toCorrect(s.score ?? 0),
    }));
    return {
      ...hw,
      subs: subsWithCorrect,
      qNums, minQ, maxQ, totalQ, totalPoints,
      avgCorrect: avgScore !== null ? toCorrect(avgScore) : null,
      bestCorrect: best !== null ? toCorrect(best) : null,
      worstCorrect: worst !== null ? toCorrect(worst) : null,
    };
  });

  // 시작 문항 번호 기준 정렬
  list.sort((a: any, b: any) => (a.minQ ?? 9999) - (b.minQ ?? 9999));

  const totalSubs = list.reduce((s: number, hw: any) => s + hw.subs.length, 0);
  const allAvgs = list.filter((hw: any) => hw.avg !== null).map((hw: any) => hw.avg);
  const overallAvg = allAvgs.length > 0
    ? Math.round(allAvgs.reduce((a: number, b: number) => a + b, 0) / allAvgs.length)
    : null;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-orange-500" />
            <h1 className="text-xl font-bold text-slate-900">과제 오버뷰</h1>
          </div>
          <Link href="/admin/homework">
            <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">뒤로</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">

        {/* 전체 요약 */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "총 과제 수", value: `${list.length}개` },
            { label: "총 제출 수", value: `${totalSubs}건` },
            { label: "전체 평균", value: overallAvg !== null ? `${overallAvg}%` : "-" },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 text-center">
              <p className="text-2xl font-black text-slate-900">{s.value}</p>
              <p className="text-xs font-bold text-slate-600 mt-1">{s.label}</p>
            </div>
          ))}
        </div>

        {/* 과제별 카드 */}
        {list.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 font-medium">
            등록된 과제가 없습니다.
          </div>
        ) : (
          <HomeworkOverviewList list={list} students={students || []} />
        )}
      </main>
    </div>
  );
}
