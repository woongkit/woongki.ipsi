export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FeedbackCards } from "./FeedbackCards";

export default async function FeedbackExamPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const { examId } = await params;
  const supabase = await createClient();

  const { data: exam } = await supabase
    .from("exams")
    .select("*")
    .eq("id", examId)
    .single();

  if (!exam) notFound();

  // 제출 목록 (학생 정보 포함)
  const { data: submissions } = await supabase
    .from("submissions")
    .select("id, student_id, student_name, score, total_points, percentage, rank")
    .eq("exam_id", examId)
    .order("rank", { ascending: true });

  if (!submissions || submissions.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white shadow-sm border-b border-slate-200">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <div>
              <h1 className="text-base font-bold text-slate-900">{exam.title}</h1>
              <p className="text-sm text-slate-600 font-medium">피드백 메시지</p>
            </div>
            <Link href="/admin/feedback">
              <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">뒤로</Button>
            </Link>
          </div>
        </header>
        <div className="text-center py-20 text-slate-500 font-medium">제출한 학생이 없습니다.</div>
      </div>
    );
  }

  // 전체 평균
  const avg = Math.round(
    submissions.reduce((s: number, sub: any) => s + sub.percentage, 0) / submissions.length
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-900">{exam.title}</h1>
            <p className="text-sm text-slate-600 font-medium">
              {new Date(exam.exam_date).toLocaleDateString("ko-KR", {
                year: "numeric", month: "long", day: "numeric",
              })} · {submissions.length}명 응시 · 평균 {avg}점
            </p>
          </div>
          <Link href="/admin/feedback">
            <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">뒤로</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <FeedbackCards
          exam={exam}
          submissions={submissions}
          avg={avg}
        />
      </main>
    </div>
  );
}
