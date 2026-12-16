export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import React from "react";
import type { Submission } from "@/types";
import { RankCalculateButton } from "./RankCalculateButton";
import { EssayScoreInput } from "./EssayScoreInput";
import { GradeOverrideSection } from "./GradeOverrideSection";
import { StudentAnswerDetail } from "./StudentAnswerDetail";
import { ManualAnswerInput } from "./ManualAnswerInput";
import { DeleteSubmissionButton } from "./DeleteSubmissionButton";
import { DeleteAllSubmissionsButton } from "./DeleteAllSubmissionsButton";
import { BatchWrongNoteButton } from "./BatchWrongNoteButton";

export default async function ExamResultsPage({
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

  const { data: submissions } = await supabase
    .from("submissions")
    .select("*, students(name, class_name)")
    .eq("exam_id", examId)
    .order("score", { ascending: false });

  // 주관식 문항 여부 및 총 주관식 배점 확인
  const { data: questions } = await supabase
    .from("questions")
    .select("id, question_number, question_text, question_type, correct_answer, points")
    .eq("exam_id", examId)
    .order("question_number", { ascending: true });

  const essayQuestions = (questions || []).filter((q: any) => q.question_type === "short_answer");
  const hasEssay = essayQuestions.length > 0;
  const maxEssayPoints = essayQuestions.reduce((sum: number, q: any) => sum + (q.points || 0), 0);

  const scores = (submissions || []).map((s: any) => s.percentage);
  const avg = scores.length > 0 ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length) : 0;
  const max = scores.length > 0 ? Math.max(...scores) : 0;
  const min = scores.length > 0 ? Math.min(...scores) : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-black text-slate-900">{exam.title}</h1>
            <p className="text-sm text-slate-600 font-semibold mt-0.5">
              {new Date(exam.exam_date).toLocaleDateString("ko-KR")} · {(submissions || []).length}명 응시
              {hasEssay && (
                <span className="ml-2 text-xs bg-orange-100 text-orange-700 border border-orange-200 px-2 py-0.5 rounded-full font-bold">
                  주관식 {maxEssayPoints}점 포함
                </span>
              )}
            </p>
          </div>
          <Link href="/admin/results">
            <Button variant="outline" size="sm" className="border-slate-300 text-slate-800 font-semibold hover:bg-slate-100">뒤로</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {/* 통계 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "응시 인원", value: `${(submissions || []).length}명` },
            { label: "평균", value: `${avg}%` },
            { label: "최고", value: `${max}%` },
            { label: "최저", value: `${min}%` },
          ].map((s) => (
            <Card key={s.label} className="border border-slate-200 shadow-sm bg-white">
              <CardContent className="py-4 text-center">
                <p className="text-2xl font-black text-purple-700">{s.value}</p>
                <p className="text-xs text-slate-600 font-bold mt-1">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 주관식 안내 */}
        {hasEssay && (
          <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-3 text-sm text-orange-800">
            <p className="font-bold mb-1">📝 주관식 채점 안내</p>
            <p className="font-medium">주관식 문항({essayQuestions.length}개 · 총 {maxEssayPoints}점)은 자동 채점되지 않습니다.</p>
            <p className="text-orange-700 text-xs mt-0.5">아래 표에서 학생별로 주관식 점수를 직접 입력하고 저장해주세요. 저장 후 석차를 계산하세요.</p>
          </div>
        )}

        {/* 문제 정답 조정 */}
        <GradeOverrideSection questions={(questions || []) as any} />

        {/* 액션 버튼 */}
        <div className="flex flex-wrap items-center gap-3">
          <RankCalculateButton examId={examId} submissions={(submissions || []) as Submission[]} />
          <BatchWrongNoteButton
            examId={examId}
            examTitle={exam.title}
            submissionCount={(submissions || []).length}
          />
          <DeleteAllSubmissionsButton
            examId={examId}
            examTitle={exam.title}
            submissionCount={(submissions || []).length}
          />
        </div>

        {/* 답안 직접 입력 */}
        <ManualAnswerInput examId={examId} questions={(questions || []) as any} />

        {/* 성적표 */}
        {(submissions || []).length > 0 ? (
          <Card className="border border-slate-200 shadow-sm bg-white overflow-hidden">
            <CardHeader className="bg-white border-b border-slate-100">
              <CardTitle className="text-base font-bold text-slate-900">전체 성적표</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70">
                      <th className="text-left py-3.5 px-4 font-bold text-slate-700">석차</th>
                      <th className="text-left py-3.5 px-4 font-bold text-slate-700">이름</th>
                      <th className="text-left py-3.5 px-4 font-bold text-slate-700 hidden sm:table-cell">반</th>
                      <th className="text-right py-3.5 px-4 font-bold text-slate-700">
                        {hasEssay ? "객관식" : "점수"}
                      </th>
                      {hasEssay && (
                        <th className="text-center py-3.5 px-4 font-bold text-orange-600">주관식</th>
                      )}
                      <th className="text-right py-3.5 px-4 font-bold text-slate-700">합계</th>
                      <th className="text-right py-3.5 px-4 font-bold text-slate-700">%</th>
                      <th className="text-right py-3.5 px-4 font-bold text-slate-700">상세</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(submissions || []).map((sub: any, idx: number) => {
                      const autoScore = sub.score - (sub.essay_score || 0);
                      const autoPoints = sub.total_points - maxEssayPoints;
                      return (
                        <React.Fragment key={sub.id}>
                        <tr className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4">
                            {sub.rank != null ? (
                              <span className="font-bold text-slate-800">
                                {sub.rank === 1 ? "🥇" : sub.rank === 2 ? "🥈" : sub.rank === 3 ? "🥉" : `${sub.rank}위`}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-bold">{idx + 1}</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-900">{sub.student_name}</td>
                          <td className="py-3.5 px-4 text-slate-600 font-medium hidden sm:table-cell">
                            {sub.students?.class_name || "-"}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono">
                            {hasEssay ? (
                              <span className="text-slate-700 font-semibold">
                                {autoScore}
                                <span className="text-slate-400 font-normal">/{autoPoints}</span>
                              </span>
                            ) : (
                              <span>
                                <span className="font-bold text-purple-700">{sub.score}</span>
                                <span className="text-slate-400 font-normal">/{sub.total_points}</span>
                              </span>
                            )}
                          </td>
                          {hasEssay && (
                            <td className="py-3.5 px-4 text-center">
                              <EssayScoreInput
                                submissionId={sub.id}
                                initialScore={sub.essay_score || 0}
                                maxEssayPoints={maxEssayPoints}
                              />
                            </td>
                          )}
                          <td className="py-3.5 px-4 text-right font-mono">
                            <span className="font-bold text-purple-700">{sub.score}</span>
                            <span className="text-slate-400 font-normal">/{sub.total_points}</span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <Badge className={`text-xs font-bold ${
                              sub.percentage >= 80 ? "bg-emerald-100 text-emerald-800 border border-emerald-300" :
                              sub.percentage >= 60 ? "bg-amber-100 text-amber-800 border border-amber-300" :
                              "bg-rose-100 text-rose-800 border border-rose-300"
                            }`}>
                              {sub.percentage}%
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex gap-1 justify-end items-center">
                              <Link href={`/result/${sub.id}`}>
                                <Button variant="ghost" size="sm" className="text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100">관리자</Button>
                              </Link>
                              <Link href={`/my-result/${sub.id}`}>
                                <Button variant="ghost" size="sm" className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50">학생</Button>
                              </Link>
                              <DeleteSubmissionButton submissionId={sub.id} studentName={sub.student_name} />
                            </div>
                          </td>
                        </tr>
                        <tr className="border-b border-slate-100">
                          <td colSpan={hasEssay ? 8 : 7} className="px-4 pb-3">
                            <StudentAnswerDetail
                              submissionId={sub.id}
                              questions={(questions || []) as any}
                            />
                          </td>
                        </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="text-center py-12 text-gray-400">
            아직 제출한 학생이 없습니다.
          </div>
        )}
      </main>
    </div>
  );
}
