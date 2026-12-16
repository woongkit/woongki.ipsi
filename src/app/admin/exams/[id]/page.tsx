export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QrCode } from "lucide-react";
import { notFound } from "next/navigation";
import type { Question } from "@/types";
import { QuestionList } from "./QuestionList";
import { AddQuestionForm } from "./AddQuestionForm";
import { PDFUploadForm } from "./PDFUploadForm";
import { CSVImportForm } from "./CSVImportForm";
import { GenerateExplanationsButton } from "./GenerateExplanationsButton";

export default async function ExamDetailPage({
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
    .single();

  if (!exam) notFound();

  const { data: questions } = await supabase
    .from("questions")
    .select("*, vocabulary_items(*)")
    .eq("exam_id", id)
    .order("question_number", { ascending: true });

  const totalPoints = (questions || []).reduce((sum: number, q: Question) => sum + q.points, 0);
  const missingExplanations = (questions || []).filter(
    (q: Question) => !q.explanation?.trim() && q.question_type !== "vocabulary"
  ).length;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-900">{exam.title}</h1>
              <p className="text-sm text-slate-600 font-medium mt-1">
                {new Date(exam.exam_date).toLocaleDateString("ko-KR", {
                  year: "numeric", month: "long", day: "numeric"
                })}
                {" "}· 총 {(questions || []).length}문제 · {totalPoints}점
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              {exam.is_active && (
                <Badge className="bg-emerald-600 text-white font-bold">응시 중</Badge>
              )}
              <Link href="/admin/exams">
                <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">목록</Button>
              </Link>
              <Link href={`/admin/exams/${id}/qr`}>
                <Button size="sm" className="gap-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                  <QrCode className="w-3 h-3" /> QR 보기
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* 문제 추가 방법 */}
        <div className="flex flex-wrap items-center gap-3">
          <AddQuestionForm examId={id} nextNumber={(questions || []).length + 1} />
          <PDFUploadForm examId={id} startNumber={(questions || []).length + 1} />
          <GenerateExplanationsButton examId={id} missingCount={missingExplanations} />
        </div>

        {/* CSV 답안 일괄 등록 */}
        {(questions || []).length > 0 && (
          <CSVImportForm examId={id} questions={(questions || []) as Question[]} />
        )}

        {/* 문제 목록 */}
        <QuestionList questions={(questions || []) as Question[]} examId={id} />
      </main>
    </div>
  );
}
