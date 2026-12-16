export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { CheckCircle, XCircle, Clock, BookMarked, Trophy } from "lucide-react";
import { BookmarkButton } from "@/components/BookmarkButton";

export default async function MyResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cookieStore = await cookies();
  const studentId = cookieStore.get("student_id")?.value;

  if (!studentId) redirect(`/login?redirect=/my-result/${id}`);

  const supabase = await createClient();

  const { data: submission } = await supabase
    .from("submissions")
    .select("*, exams(title, exam_date, is_published)")
    .eq("id", id)
    .single();

  if (!submission) notFound();

  if (submission.student_id && submission.student_id !== studentId) {
    redirect("/student");
  }

  const exam = submission.exams as any;

  if (!exam?.is_published) {
    return (
      <div className="min-h-screen y2k-bg flex items-center justify-center px-4 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-amber-500/8 blur-[120px]" />
        </div>
        <div className="w-full max-w-sm relative z-10">
          <div className="y2k-glass rounded-2xl p-10 text-center space-y-4">
            <Clock className="w-14 h-14 text-amber-400 mx-auto" />
            <h1 className="text-[20px] font-black text-gray-900">결과 공개 전입니다</h1>
            <p className="text-[13px] text-gray-400">
              선생님이 결과를 공개하면 이 페이지에서 확인할 수 있습니다.
            </p>
            <p className="text-[12px] text-gray-300">{exam?.title}</p>
            <Link href="/">
              <button className="w-full y2k-btn py-2.5 text-[13px] mt-2">홈으로</button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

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

  // 문항별 전체 오답률 계산
  const questionIds = (answers || []).map((a: any) => a.question_id).filter(Boolean);
  const errorRateMap = new Map<string, number>();

  if (questionIds.length > 0) {
    const { data: allAnswers } = await supabase
      .from("submission_answers")
      .select("question_id, is_correct")
      .in("question_id", questionIds);

    if (allAnswers) {
      const statsMap = new Map<string, { total: number; wrong: number }>();
      for (const a of allAnswers as any[]) {
        if (!a.question_id) continue;
        const s = statsMap.get(a.question_id) || { total: 0, wrong: 0 };
        s.total++;
        if (!a.is_correct) s.wrong++;
        statsMap.set(a.question_id, s);
      }
      for (const [qId, stat] of statsMap) {
        errorRateMap.set(qId, stat.total > 0 ? Math.round((stat.wrong / stat.total) * 100) : 0);
      }
    }
  }
  const correctCount = (answers || []).filter((a: any) => a.is_correct).length;
  const wrongCount = (answers || []).filter((a: any) => !a.is_correct).length;

  const grade =
    submission.percentage >= 90 ? "A"
    : submission.percentage >= 80 ? "B"
    : submission.percentage >= 70 ? "C"
    : submission.percentage >= 60 ? "D"
    : "F";

  return (
    <div className="min-h-screen y2k-bg">
      {/* 헤더 */}
      <header className="sticky top-0 z-20 bg-gray-50/80 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 h-[56px] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-black text-gray-900 truncate">{submission.student_name}님의 결과</p>
            <p className="text-[11px] text-gray-400 truncate">{exam?.title}</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link href={`/my-result/${id}/review`}>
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
        <div className="y2k-gradient-border-2xl y2k-glow">
          <div className="bg-white rounded-[calc(1.25rem-1px)] p-6 text-center">
            <div className="flex items-center justify-center gap-10 mb-6">
              <div>
                <p className="text-[64px] font-black y2k-gradient-text leading-none">{submission.score}</p>
                <p className="text-[13px] text-gray-400 mt-1">/ {submission.total_points}점</p>
              </div>
              <div className="border-l border-gray-200 pl-10">
                <p className="text-[40px] font-black y2k-gradient-text leading-none">{grade}</p>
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

            {submission.rank && (
              <div className="mt-5 inline-flex items-center gap-2 bg-yellow-400/10 border border-yellow-400/20 rounded-full px-4 py-1.5">
                <Trophy className="w-3.5 h-3.5 text-yellow-400" />
                <span className="text-[13px] text-yellow-400 font-bold">석차 {submission.rank}위</span>
              </div>
            )}
          </div>
        </div>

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
              const errorRate = errorRateMap.get(q.id) ?? null;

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
                          <div className="mt-2 p-3 bg-violet-500/10 border border-violet-500/20 rounded-xl">
                            <p className="text-[11px] text-violet-400 font-bold mb-1">해설</p>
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
                      {errorRate !== null && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            errorRate >= 60
                              ? "bg-red-500/15 text-red-400"
                              : errorRate >= 30
                              ? "bg-orange-500/15 text-orange-400"
                              : "bg-gray-100 text-gray-400"
                          }`}
                          title="전체 응시자 오답률"
                        >
                          오답률 {errorRate}%
                        </span>
                      )}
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
