export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ClinicFeedbackCards } from "./ClinicFeedbackCards";

export default async function ClinicFeedbackExamPage({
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

  // 제출 목록
  const { data: submissions } = await supabase
    .from("submissions")
    .select("id, student_id, student_name, score, total_points, percentage, rank")
    .eq("exam_id", examId)
    .order("rank", { ascending: true, nullsFirst: false });

  if (!submissions || submissions.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white shadow-sm border-b border-slate-200">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <div>
              <h1 className="text-base font-bold text-slate-900">{exam.title}</h1>
              <p className="text-sm text-slate-600 font-medium">클리닉 피드백</p>
            </div>
            <Link href="/admin/clinic-feedback">
              <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">뒤로</Button>
            </Link>
          </div>
        </header>
        <div className="text-center py-20 text-slate-500 font-medium">제출한 학생이 없습니다.</div>
      </div>
    );
  }

  // 문항 목록
  const { data: questions } = await supabase
    .from("questions")
    .select("id, question_number, question_type, points, category")
    .eq("exam_id", examId)
    .order("question_number", { ascending: true });

  // 모든 오답 데이터 (한 번에 조회)
  const submissionIds = submissions.map((s: any) => s.id);
  const { data: wrongAnswers } = await supabase
    .from("submission_answers")
    .select("submission_id, question_id")
    .in("submission_id", submissionIds)
    .eq("is_correct", false);

  // 통계 (0점 미응시자 제외)
  const participants = submissions.filter((s: any) => s.score > 0);
  const participantCount = participants.length || 1;
  const avgScore = Math.round(
    participants.reduce((a: number, s: any) => a + s.score, 0) / participantCount * 10
  ) / 10;
  const avgPct = Math.round(participants.reduce((a: number, s: any) => a + s.percentage, 0) / participantCount);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold text-slate-900">{exam.title}</h1>
            <p className="text-sm text-slate-600 font-medium">
              {new Date(exam.exam_date).toLocaleDateString("ko-KR", {
                year: "numeric", month: "long", day: "numeric",
              })} · {submissions.length}명 응시 · 평균 {avgScore}점 ({avgPct}%)
            </p>
          </div>
          <Link href="/admin/clinic-feedback">
            <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">뒤로</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <ClinicFeedbackCards
          exam={exam}
          submissions={submissions}
          questions={questions || []}
          wrongAnswers={wrongAnswers || []}
          avg={avgScore}
        />
      </main>
    </div>
  );
}
