export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ResultsTable } from "./ResultsTable";

function grade(pct: number) {
  if (pct >= 90) return { label: "A", color: "text-green-600" };
  if (pct >= 80) return { label: "B", color: "text-blue-600" };
  if (pct >= 70) return { label: "C", color: "text-yellow-600" };
  if (pct >= 60) return { label: "D", color: "text-orange-600" };
  return { label: "F", color: "text-red-600" };
}

export default async function HomeworkResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: exam } = await supabase
    .from("exams")
    .select("*")
    .eq("id", id)
    .eq("type", "homework")
    .single();

  if (!exam) notFound();

  const { data: submissions } = await supabase
    .from("submissions")
    .select("*, students(name, class_name)")
    .eq("exam_id", id)
    .order("submitted_at", { ascending: false });

  const subs = submissions || [];
  const scores = subs.map((s: any) => s.percentage);
  const avg = scores.length > 0 ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length) : 0;
  const max = scores.length > 0 ? Math.max(...scores) : 0;
  const min = scores.length > 0 ? Math.min(...scores) : 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-900">{exam.title}</h1>
            <p className="text-sm text-slate-600 font-medium">제출 현황 · {subs.length}명 제출</p>
          </div>
          <Link href="/admin/homework">
            <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">목록</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* 통계 */}
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: "제출 인원", value: `${subs.length}명` },
            { label: "평균", value: `${avg}%` },
            { label: "최고", value: `${max}%` },
            { label: "최저", value: `${min}%` },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-xl border p-4 text-center">
              <p className="text-xl font-bold text-gray-800">{s.value}</p>
              <p className="text-xs text-gray-400 mt-1">{s.label}</p>
            </div>
          ))}
        </div>

        {/* 제출 목록 */}
        {subs.length === 0 ? (
          <div className="bg-white rounded-xl border p-12 text-center text-gray-400">
            아직 제출한 학생이 없습니다.
          </div>
        ) : (
          <ResultsTable subs={subs} />
        )}
      </main>
    </div>
  );
}
