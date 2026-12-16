export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Question } from "@/types";

export default async function StudentAnswerSheetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: submission } = await supabase
    .from("submissions")
    .select("*, exams(id, title, exam_date, type)")
    .eq("id", id)
    .single();

  if (!submission) notFound();

  const exam = submission.exams as any;

  const { data: questions } = await supabase
    .from("questions")
    .select("*, vocabulary_items(*)")
    .eq("exam_id", exam.id)
    .order("question_number", { ascending: true });

  const qs = [...(questions || [])].sort(
    (a, b) => Number(a.question_number) - Number(b.question_number)
  ) as Question[];

  const totalPoints = qs.reduce((s, q) => s + q.points, 0);

  return (
    <div className="min-h-screen bg-white">
      {/* 헤더 */}
      <header className="sticky top-0 z-20 bg-white border-b border-gray-200 shadow-sm no-print">
        <div className="max-w-2xl mx-auto px-4 h-[52px] flex items-center justify-between">
          <Link href={`/homework-result/${id}`}>
            <button className="text-[13px] text-gray-500 hover:text-gray-800 transition-colors">
              ← 결과로 돌아가기
            </button>
          </Link>
          <button
            onClick={() => window.print()}
            className="text-[13px] font-semibold bg-gray-900 text-white px-4 py-1.5 rounded-lg hover:bg-gray-700 transition-colors"
          >
            인쇄
          </button>
        </div>
      </header>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white; }
          @page { margin: 15mm; size: A4; }
        }
      `}</style>

      <main className="max-w-2xl mx-auto px-4 py-8">
        {/* 제목 */}
        <div className="border-b-2 border-gray-800 pb-3 mb-6">
          <h1 className="text-xl font-bold text-gray-900">{exam.title} — 답지</h1>
          <p className="text-sm text-gray-500 mt-1">
            총 {qs.length}문제 · {totalPoints}점
            {exam.exam_date &&
              ` · ${new Date(exam.exam_date).toLocaleDateString("ko-KR", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}`}
          </p>
        </div>

        {/* 답안 표 */}
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 px-3 py-2 text-center w-16 whitespace-nowrap">번호</th>
              <th className="border border-gray-300 px-3 py-2 text-left whitespace-nowrap">정답</th>
              <th className="border border-gray-300 px-3 py-2 text-left whitespace-nowrap">해설</th>
            </tr>
          </thead>
          <tbody>
            {qs.map((q) => (
              <tr key={q.id} className="hover:bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 text-center font-bold text-gray-900">
                  {q.question_number}
                </td>
                <td className="border border-gray-300 px-3 py-2 font-medium text-gray-900">
                  {q.question_type === "vocabulary" && q.vocabulary_items && q.vocabulary_items.length > 0 ? (
                    <div className="space-y-0.5">
                      {q.vocabulary_items.map((v: any, i: number) => (
                        <div key={i}>
                          <span className="font-semibold">{v.word}</span> — {v.meaning}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div>
                      <span>{q.correct_answer || <span className="text-gray-400">-</span>}</span>
                      {(q as any).extra_answers?.length > 0 && (
                        <div className="text-xs text-blue-600 mt-0.5">
                          복수 정답: {(q as any).extra_answers.join(", ")}
                        </div>
                      )}
                    </div>
                  )}
                </td>
                <td className="border border-gray-300 px-3 py-2 text-gray-600 text-xs">
                  {q.explanation || ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    </div>
  );
}
