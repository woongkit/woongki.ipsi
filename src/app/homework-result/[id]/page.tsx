export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { CheckCircle, XCircle, BookMarked, FileText } from "lucide-react";
import { BookmarkButton } from "@/components/BookmarkButton";

export default async function HomeworkResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: submission } = await supabase
    .from("submissions")
    .select("*, exams(title, exam_date, type)")
    .eq("id", id)
    .single();

  if (!submission) notFound();

  const exam = submission.exams as any;

  const { data: answers } = await supabase
    .from("submission_answers")
    .select("*, questions(*, vocabulary_items(*))")
    .eq("submission_id", id)
    .order("questions(question_number)", { ascending: true });

  const { data: bookmarks } = await supabase
    .from("question_bookmarks")
    .select("question_id")
    .eq("submission_id", id);

  const bookmarkedIds = new Set((bookmarks || []).map((b: any) => b.question_id));
  const correctCount = (answers || []).filter((a: any) => a.is_correct).length;
  const wrongCount = (answers || []).filter((a: any) => !a.is_correct).length;
  const wrongNums = (answers || [])
    .filter((a: any) => !a.is_correct && a.questions)
    .map((a: any) => a.questions.question_number)
    .sort((a: number, b: number) => a - b);

  const grade =
    submission.percentage >= 90 ? "A"
    : submission.percentage >= 80 ? "B"
    : submission.percentage >= 70 ? "C"
    : submission.percentage >= 60 ? "D"
    : "F";

  return (
    <div className="min-h-screen y2k-bg">
      <header className="sticky top-0 z-20 bg-gray-50/80 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 h-[56px] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-black text-gray-900 truncate">{submission.student_name}님의 과제 결과</p>
            <p className="text-[11px] text-gray-400 truncate">{exam?.title}</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link href={`/homework-result/${id}/answer-sheet`}>
              <button className="inline-flex items-center gap-1 text-[12px] text-gray-400 hover:text-gray-600 border border-gray-200 hover:border-gray-300 rounded-full px-3 py-1.5 transition-colors">
                <FileText className="w-3 h-3" /> 답지
              </button>
            </Link>
            <Link href={`/homework-result/${id}/review`}>
              <button className="inline-flex items-center gap-1 text-[12px] text-gray-400 hover:text-gray-600 border border-gray-200 hover:border-gray-300 rounded-full px-3 py-1.5 transition-colors">
                <BookMarked className="w-3 h-3" /> 체크 문제
              </button>
            </Link>
            <Link href="/">
              <button className="text-[12px] text-gray-400 hover:text-gray-600 border border-gray-200 hover:border-gray-300 rounded-full px-3 py-1.5 transition-colors">
                홈
              </button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-5">

        {/* 점수 카드 */}
        <div className="rounded-3xl overflow-hidden" style={{ border: "2px solid transparent", background: "linear-gradient(#0d0d20, #0d0d20) padding-box, linear-gradient(135deg, #f97316, #f59e0b) border-box" }}>
          <div className="bg-white p-6 text-center">
            <div className="inline-flex items-center gap-2 mb-4 px-3 py-1 rounded-full text-[12px] font-bold text-orange-400 bg-orange-400/10 border border-orange-400/20">
              과제 결과
            </div>
            <div className="flex items-center justify-center gap-10 mb-6">
              <div>
                <p className="text-[64px] font-black leading-none" style={{ background: "linear-gradient(135deg, #f97316, #f59e0b)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                  {submission.score}
                </p>
                <p className="text-[13px] text-gray-400 mt-1">/ {submission.total_points}점</p>
              </div>
              <div className="border-l border-gray-200 pl-10">
                <p className="text-[40px] font-black leading-none" style={{ background: "linear-gradient(135deg, #f97316, #f59e0b)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                  {grade}
                </p>
                <p className="text-[13px] text-gray-400 mt-1">{submission.percentage}%</p>
              </div>
            </div>

            <div className="flex justify-center gap-8">
              <div className="text-center">
                <p className="text-[24px] font-black text-green-400">{correctCount}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">맞은 문제</p>
              </div>
              <div className="text-center">
                <p className="text-[24px] font-black text-red-400">{wrongCount}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">틀린 문제</p>
              </div>
              <div className="text-center">
                <p className="text-[24px] font-black text-yellow-400">{bookmarkedIds.size}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">체크한 문제</p>
              </div>
            </div>
          </div>
        </div>

        {/* 오답 번호 요약 */}
        {wrongNums.length > 0 && (
          <div className="rounded-2xl px-4 py-4 border border-red-500/20 bg-red-500/[0.04]">
            <p className="text-[12px] font-bold text-red-400 mb-2">오답 문항 ({wrongNums.length}개)</p>
            <div className="flex flex-wrap gap-2">
              {wrongNums.map((n: number) => (
                <span key={n} className="w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-black bg-red-500/15 text-red-400">
                  {n}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 문항별 결과 */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-black text-gray-900">문항별 결과</h2>
            <p className="text-[11px] text-gray-400">★ 체크하면 복습 노트에 저장</p>
          </div>
          <div className="space-y-3">
            {(answers || []).map((answer: any) => {
              const q = answer.questions;
              if (!q) return null;
              const isBookmarked = bookmarkedIds.has(q.id);

              return (
                <div
                  key={answer.id}
                  className={`y2k-glass rounded-2xl px-4 py-4 border transition-all ${
                    answer.is_correct
                      ? "border-green-500/20 bg-green-500/[0.04]"
                      : "border-red-500/20 bg-red-500/[0.04]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {answer.is_correct ? (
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
                            const isStudentAnswer = answer.student_answer === String(n);
                            return (
                              <p key={n} className={`text-[12px] px-2.5 py-1 rounded-lg ${
                                isCorrect
                                  ? "bg-green-500/15 text-green-300 font-bold"
                                  : isStudentAnswer && !answer.is_correct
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
                          <span className={answer.is_correct ? "text-green-400 font-bold" : "text-red-400 font-bold"}>
                            {answer.student_answer || "(미응답)"}
                          </span>
                        </p>
                        {!answer.is_correct && (
                          <p>
                            <span className="text-gray-400">정답: </span>
                            <span className="text-green-400 font-bold">{q.correct_answer}</span>
                          </p>
                        )}
                        {q.explanation && (
                          <div className="mt-2 p-3 bg-orange-500/10 border border-orange-500/20 rounded-xl">
                            <p className="text-[11px] text-orange-400 font-bold mb-1">해설</p>
                            <p className="text-[12px] text-gray-500 whitespace-pre-line">{q.explanation}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        answer.is_correct
                          ? "bg-green-500/15 text-green-400"
                          : "bg-red-500/15 text-red-400"
                      }`}>
                        {q.points}점
                      </span>
                      <BookmarkButton
                        submissionId={id}
                        questionId={q.id}
                        initialBookmarked={isBookmarked}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
