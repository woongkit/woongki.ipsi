export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Star, BookMarked, CheckCircle, XCircle } from "lucide-react";

export default async function HomeworkReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: submission } = await supabase
    .from("submissions")
    .select("*, exams(title)")
    .eq("id", id)
    .single();

  if (!submission) notFound();

  const { data: bookmarks } = await supabase
    .from("question_bookmarks")
    .select("question_id, questions(*, vocabulary_items(*))")
    .eq("submission_id", id)
    .order("created_at", { ascending: true });

  const { data: answers } = await supabase
    .from("submission_answers")
    .select("question_id, student_answer, is_correct")
    .eq("submission_id", id);

  const answerMap = new Map(
    (answers || []).map((a: any) => [a.question_id, a])
  );

  return (
    <div className="min-h-screen y2k-bg">
      <header className="sticky top-0 z-20 bg-gray-50/80 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 h-[56px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Star className="w-4 h-4 text-yellow-400 fill-yellow-400 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-[14px] font-black text-gray-900 leading-none">복습 노트 (과제)</p>
              <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                {submission.student_name}님 · {(submission.exams as any)?.title}
              </p>
            </div>
          </div>
          <Link href={`/homework-result/${id}`}>
            <button className="text-[12px] text-gray-400 hover:text-gray-600 border border-gray-200 hover:border-gray-300 rounded-full px-3 py-1.5 transition-colors flex-shrink-0">
              결과로 돌아가기
            </button>
          </Link>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {(!bookmarks || bookmarks.length === 0) ? (
          <div className="text-center py-16">
            <BookMarked className="w-10 h-10 mx-auto mb-3 text-gray-200" />
            <p className="text-[14px] text-gray-400">체크한 문제가 없습니다.</p>
            <p className="text-[12px] text-gray-300 mt-1">결과 페이지에서 ★ 버튼을 눌러 문제를 추가하세요.</p>
            <Link href={`/homework-result/${id}`}>
              <button className="mt-5 text-[13px] y2k-btn px-5 py-2">결과 페이지로 이동</button>
            </Link>
          </div>
        ) : (
          <>
            <p className="text-[13px] text-gray-400">체크한 문제 {bookmarks.length}개</p>
            {bookmarks.map((b: any) => {
              const q = b.questions;
              if (!q) return null;
              const answer = answerMap.get(q.id) as any;
              return (
                <div
                  key={b.question_id}
                  className={`y2k-glass rounded-2xl px-4 py-4 border ${
                    answer?.is_correct
                      ? "border-green-500/20 bg-green-500/[0.03]"
                      : "border-red-500/20 bg-red-500/[0.03]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {answer?.is_correct ? (
                      <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-gray-900 whitespace-pre-line">
                        {q.question_number}번. {q.question_text}
                      </p>

                      {q.question_type === "multiple_choice" && (
                        <div className="mt-2 space-y-1">
                          {[1,2,3,4,5].map((n: number) => {
                            const opt = q[`option_${n}`];
                            if (!opt) return null;
                            const isCorrect = q.correct_answer === String(n);
                            const isStudentAnswer = answer?.student_answer === String(n);
                            return (
                              <p key={n} className={`text-[12px] px-2.5 py-1 rounded-lg ${
                                isCorrect
                                  ? "bg-green-500/15 text-green-300 font-bold"
                                  : isStudentAnswer && !answer?.is_correct
                                  ? "bg-red-500/15 text-red-300 line-through"
                                  : "text-gray-400"
                              }`}>
                                {n}. {opt}{isCorrect ? " ✓" : ""}
                              </p>
                            );
                          })}
                        </div>
                      )}

                      <div className="mt-2.5 space-y-1 text-[13px]">
                        <p>
                          <span className="text-gray-400">내 답: </span>
                          <span className={answer?.is_correct ? "text-green-400 font-bold" : "text-red-400 font-bold"}>
                            {answer?.student_answer || "(미응답)"}
                          </span>
                        </p>
                        {!answer?.is_correct && (
                          <p>
                            <span className="text-gray-400">정답: </span>
                            <span className="text-green-400 font-bold">{q.correct_answer}</span>
                          </p>
                        )}
                        {q.explanation && (
                          <div className="mt-2 p-3 bg-orange-500/10 border border-orange-500/20 rounded-xl">
                            <p className="text-[11px] font-bold text-orange-400 mb-1">해설</p>
                            <p className="text-[12px] text-gray-500 whitespace-pre-line">{q.explanation}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                      answer?.is_correct
                        ? "bg-green-500/15 text-green-400"
                        : "bg-red-500/15 text-red-400"
                    }`}>
                      {q.points}점
                    </span>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </main>
    </div>
  );
}
