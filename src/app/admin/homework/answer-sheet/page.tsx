export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "../PrintButton";
import type { Question } from "@/types";

export default async function HomeworkAnswerSheetAllPage() {
  const supabase = await createClient();

  const { data: homeworks } = await supabase
    .from("exams")
    .select("id, title, exam_date")
    .eq("type", "homework")
    .order("exam_date", { ascending: false });

  const hwIds = (homeworks || []).map((hw: any) => hw.id);
  const { data: allQuestions } = await supabase
    .from("questions")
    .select("*, vocabulary_items(*)")
    .in("exam_id", hwIds)
    .order("question_number", { ascending: true });

  const list = (homeworks || [])
    .map((hw: any) => ({
      ...hw,
      questions: (allQuestions || []).filter((q: any) => q.exam_id === hw.id),
    }))
    .sort((a: any, b: any) => {
      const aMin = a.questions.length > 0 ? Math.min(...a.questions.map((q: any) => Number(q.question_number))) : 0;
      const bMin = b.questions.length > 0 ? Math.min(...b.questions.map((q: any) => Number(q.question_number))) : 0;
      return aMin - bMin;
    });

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .page-break { page-break-before: always; }
          body { background: white; }
          @page { margin: 15mm; size: A4; }
        }
      `}</style>

      <div className="min-h-screen bg-white p-6 max-w-4xl mx-auto">
        {/* 툴바 */}
        <div className="no-print flex items-center gap-3 mb-6">
          <a href="/admin/homework" className="text-sm text-gray-500 hover:text-gray-700">← 과제 목록</a>
          <PrintButton label="통합 답지 인쇄 / PDF 저장" />
        </div>

        <h1 className="text-2xl font-bold text-gray-900 border-b-2 border-gray-800 pb-3 mb-8">
          과제 통합 답지
        </h1>

        {list.map((hw: any, idx: number) => {
          const qs: Question[] = hw.questions;
          const totalPoints = qs.reduce((s: number, q: Question) => s + q.points, 0);
          return (
            <div key={hw.id} className={idx > 0 ? "page-break mt-10" : ""}>
              <div className="border-b border-gray-400 pb-2 mb-4">
                <h2 className="text-lg font-bold text-gray-800">{hw.title}</h2>
                <p className="text-xs text-gray-500">
                  총 {qs.length}문제 · {totalPoints}점
                  {hw.exam_date && ` · ${new Date(hw.exam_date).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}`}
                </p>
              </div>

              {qs.length === 0 ? (
                <p className="text-sm text-gray-400 italic">문제가 없습니다.</p>
              ) : (
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="border border-gray-300 px-3 py-1.5 text-center w-16 whitespace-nowrap">번호</th>
                      <th className="border border-gray-300 px-3 py-1.5 text-left whitespace-nowrap">정답</th>
                      <th className="border border-gray-300 px-3 py-1.5 text-left whitespace-nowrap">해설</th>
                    </tr>
                  </thead>
                  <tbody>
                    {qs.map((q: Question) => (
                      <tr key={q.id}>
                        <td className="border border-gray-300 px-3 py-1.5 text-center font-bold">{q.question_number}</td>
                        <td className="border border-gray-300 px-3 py-1.5 font-medium">
                          {q.question_type === "vocabulary" && q.vocabulary_items && q.vocabulary_items.length > 0 ? (
                            <div className="space-y-0.5">
                              {q.vocabulary_items.map((v: any, i: number) => (
                                <div key={i}><span className="font-semibold">{v.word}</span> — {v.meaning}</div>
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
                        <td className="border border-gray-300 px-3 py-1.5 text-gray-600 text-xs">{q.explanation || ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
