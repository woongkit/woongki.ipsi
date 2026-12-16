export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { notFound } from "next/navigation";
import type { Question } from "@/types";
import { QuestionList } from "@/app/admin/exams/[id]/QuestionList";
import { AddQuestionForm } from "@/app/admin/exams/[id]/AddQuestionForm";
import { PDFUploadForm } from "@/app/admin/exams/[id]/PDFUploadForm";
import { HomeworkTitleEditor } from "./HomeworkTitleEditor";
import { AnswerSheetUploadForm } from "./AnswerSheetUploadForm";
import { GenerateExplanationsButton } from "./GenerateExplanationsButton";

export default async function HomeworkDetailPage({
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

  const { data: questions } = await supabase
    .from("questions")
    .select("*, vocabulary_items(*)")
    .eq("exam_id", id)
    .order("question_number", { ascending: true });

  const totalPoints = (questions || []).reduce((sum: number, q: Question) => sum + q.points, 0);
  const missingExplanations = (questions || []).filter((q: Question) => !q.explanation?.trim()).length;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <HomeworkTitleEditor id={id} title={exam.title} />
              <p className="text-sm text-slate-600 font-medium mt-1">
                {exam.exam_date && new Date(exam.exam_date).toLocaleDateString("ko-KR", {
                  year: "numeric", month: "long", day: "numeric"
                })}
                {" "}· 총 {(questions || []).length}문제 · {totalPoints}점
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Link href={`/admin/homework/${id}/results`}>
                <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">제출 현황</Button>
              </Link>
              <Link href="/admin/homework">
                <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">목록</Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-wrap gap-3">
          <AddQuestionForm examId={id} nextNumber={(questions || []).length + 1} />
          <PDFUploadForm examId={id} startNumber={(questions || []).length + 1} />
          <GenerateExplanationsButton examId={id} missingCount={missingExplanations} />
        </div>

        <AnswerSheetUploadForm
          examId={id}
          questions={(questions || []).map((q: any) => ({
            id: q.id,
            question_number: q.question_number,
            question_text: q.question_text,
            question_type: q.question_type,
          }))}
        />

        <QuestionList questions={(questions || []) as Question[]} examId={id} />
      </main>
    </div>
  );
}
