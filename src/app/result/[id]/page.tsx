export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Trophy, BookOpen } from "lucide-react";
import type { SubmissionAnswer } from "@/types";

export default async function ResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: submission } = await supabase
    .from("submissions")
    .select("*, exams(*)")
    .eq("id", id)
    .single();

  if (!submission) notFound();

  const { data: answers } = await supabase
    .from("submission_answers")
    .select("*, questions(*, vocabulary_items(*))")
    .eq("submission_id", id)
    .order("questions(question_number)", { ascending: true });

  const wrongAnswers = (answers || []).filter((a: SubmissionAnswer) => !a.is_correct);
  const correctCount = (answers || []).filter((a: SubmissionAnswer) => a.is_correct).length;

  const grade =
    submission.percentage >= 90
      ? { label: "A", color: "text-green-600" }
      : submission.percentage >= 80
      ? { label: "B", color: "text-blue-600" }
      : submission.percentage >= 70
      ? { label: "C", color: "text-yellow-600" }
      : submission.percentage >= 60
      ? { label: "D", color: "text-orange-600" }
      : { label: "F", color: "text-red-600" };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-500" />
            <h1 className="text-base font-bold text-gray-800">채점 결과</h1>
          </div>
          <Link href="/">
            <Button variant="outline" size="sm">홈으로</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* 점수 요약 카드 */}
        <Card className="text-center">
          <CardContent className="py-8">
            <p className="text-sm text-gray-500 mb-1">
              {(submission.exams as any)?.title}
            </p>
            <p className="text-lg font-semibold text-gray-800 mb-4">
              {submission.student_name}님의 결과
            </p>
            <div className="flex items-center justify-center gap-6">
              <div>
                <p className={`text-6xl font-bold ${grade.color}`}>
                  {submission.score}
                </p>
                <p className="text-gray-400 text-sm">/ {submission.total_points}점</p>
              </div>
              <div className="border-l pl-6">
                <p className={`text-4xl font-bold ${grade.color}`}>{grade.label}</p>
                <p className="text-gray-500 text-sm mt-1">{submission.percentage}%</p>
              </div>
            </div>
            <div className="flex justify-center gap-6 mt-6 text-sm">
              <div className="text-center">
                <p className="text-2xl font-bold text-green-600">{correctCount}</p>
                <p className="text-gray-500">맞은 문제</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-red-500">{wrongAnswers.length}</p>
                <p className="text-gray-500">틀린 문제</p>
              </div>
            </div>
            {submission.rank && (
              <div className="mt-4 px-4 py-2 bg-yellow-50 rounded-lg inline-block">
                <p className="text-sm text-yellow-800">
                  현재 석차: <span className="font-bold text-lg">{submission.rank}위</span>
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 문항별 결과 */}
        <div>
          <h2 className="font-semibold text-gray-700 mb-3">문항별 결과</h2>
          <div className="space-y-3">
            {(answers || []).map((answer: any) => {
              const q = answer.questions;
              if (!q) return null;
              return (
                <Card
                  key={answer.id}
                  className={answer.is_correct ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}
                >
                  <CardContent className="py-4 px-4">
                    <div className="flex items-start gap-3">
                      {answer.is_correct ? (
                        <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        {/* 문제 번호 + 본문 */}
                        <p className="text-sm font-medium text-gray-800 whitespace-pre-line">
                          {q.question_number}번. {q.question_text}
                        </p>

                        {/* 객관식 보기 */}
                        {q.question_type === "multiple_choice" && (
                          <div className="mt-2 space-y-1">
                            {[1,2,3,4,5].map((n: number) => {
                              const opt = q[`option_${n}`];
                              if (!opt) return null;
                              const isCorrect = q.correct_answer === String(n);
                              const isStudentAnswer = answer.student_answer === String(n);
                              return (
                                <p key={n} className={`text-xs px-2 py-1 rounded ${
                                  isCorrect ? "bg-green-100 text-green-800 font-semibold" :
                                  isStudentAnswer && !answer.is_correct ? "bg-red-100 text-red-700 line-through" :
                                  "text-gray-500"
                                }`}>
                                  {n}. {opt}{isCorrect ? " ✓" : ""}
                                </p>
                              );
                            })}
                          </div>
                        )}

                        <div className="mt-2 space-y-1 text-sm">
                          <p>
                            <span className="text-gray-500">내 답: </span>
                            <span className={answer.is_correct ? "text-green-700 font-medium" : "text-red-600 font-medium"}>
                              {answer.student_answer || "(미응답)"}
                            </span>
                          </p>
                          {!answer.is_correct && (
                            <p>
                              <span className="text-gray-500">정답: </span>
                              <span className="text-green-700 font-semibold">{q.correct_answer}</span>
                            </p>
                          )}
                          {/* 해설: 맞았어도 항상 표시 */}
                          {q.explanation && (
                            <div className="mt-2 p-2 bg-white rounded border border-yellow-200">
                              <p className="text-xs text-gray-500 font-medium mb-1">해설</p>
                              <p className="text-xs text-gray-700 whitespace-pre-line">{q.explanation}</p>
                            </div>
                          )}
                        </div>
                      </div>
                      <Badge className={`flex-shrink-0 text-xs ${answer.is_correct ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                        {q.points}점
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* 오답 노트 링크 */}
        {wrongAnswers.length > 0 && submission.student_id && (
          <div className="flex gap-3">
            <Link href={`/wrong-notes/${submission.student_id}`} className="flex-1">
              <Button variant="outline" className="w-full gap-2">
                <BookOpen className="w-4 h-4" /> 오답 노트 보기
              </Button>
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
