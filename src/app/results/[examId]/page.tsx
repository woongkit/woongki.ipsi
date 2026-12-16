export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trophy, AlertTriangle } from "lucide-react";

export default async function PublicResultsPage({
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

  if (!exam || !exam.is_published) notFound();

  const { data: submissions } = await supabase
    .from("submissions")
    .select("*")
    .eq("exam_id", examId)
    .order("rank", { ascending: true });

  const { data: questions } = await supabase
    .from("questions")
    .select("id, question_number, question_text, question_type, points")
    .eq("exam_id", examId)
    .order("question_number", { ascending: true });

  const { data: allAnswers } = await supabase
    .from("submission_answers")
    .select("question_id, is_correct");

  // 문항별 오답률 계산
  const questionStats = (questions || []).map((q: any) => {
    const qAnswers = (allAnswers || []).filter((a: any) => a.question_id === q.id);
    const wrongCount = qAnswers.filter((a: any) => !a.is_correct).length;
    const wrongRate = qAnswers.length > 0 ? Math.round((wrongCount / qAnswers.length) * 100) : 0;
    return { ...q, wrongRate, totalAnswers: qAnswers.length };
  }).sort((a: any, b: any) => b.wrongRate - a.wrongRate);

  const scores = (submissions || []).map((s: any) => s.percentage);
  const avg = scores.length > 0 ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length) : 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold text-gray-800">{exam.title}</h1>
            <p className="text-xs text-gray-500">
              {new Date(exam.exam_date).toLocaleDateString("ko-KR")} · {(submissions || []).length}명 응시
            </p>
          </div>
          <Link href="/"><Button variant="outline" size="sm">홈</Button></Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* 통계 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "응시 인원", value: `${(submissions || []).length}명` },
            { label: "평균 점수", value: `${avg}점` },
            { label: "최고 점수", value: scores.length > 0 ? `${Math.max(...scores)}점` : "-" },
            { label: "최저 점수", value: scores.length > 0 ? `${Math.min(...scores)}점` : "-" },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="py-4 text-center">
                <p className="text-2xl font-bold text-blue-600">{s.value}</p>
                <p className="text-xs text-gray-500 mt-1">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 석차 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="w-4 h-4 text-yellow-500" /> 전체 석차
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left py-2 px-4 font-medium text-gray-500">석차</th>
                    <th className="text-left py-2 px-4 font-medium text-gray-500">이름</th>
                    <th className="text-right py-2 px-4 font-medium text-gray-500">점수</th>
                    <th className="text-right py-2 px-4 font-medium text-gray-500">결과</th>
                  </tr>
                </thead>
                <tbody>
                  {(submissions || []).map((s: any, idx: number) => (
                    <tr key={s.id} className="border-b last:border-0 hover:bg-gray-50">
                      <td className="py-2 px-4 font-medium">
                        {s.rank === 1 ? "🥇" : s.rank === 2 ? "🥈" : s.rank === 3 ? "🥉" : s.rank ? `${s.rank}위` : `${idx+1}`}
                      </td>
                      <td className="py-2 px-4">{s.student_name}</td>
                      <td className="py-2 px-4 text-right">
                        <span className="font-bold">{s.score}</span>
                        <span className="text-gray-400">/{s.total_points}</span>
                      </td>
                      <td className="py-2 px-4 text-right">
                        <Link href={`/my-result/${s.id}`}>
                          <Button variant="ghost" size="sm" className="text-xs h-7">보기</Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* 오답률 높은 문항 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-orange-500" /> 오답률 높은 문항
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="text-left py-2 px-4 font-medium text-gray-500">문항</th>
                  <th className="text-left py-2 px-4 font-medium text-gray-500 hidden sm:table-cell">내용</th>
                  <th className="text-right py-2 px-4 font-medium text-gray-500">오답률</th>
                </tr>
              </thead>
              <tbody>
                {questionStats.filter((q: any) => q.totalAnswers > 0).map((q: any) => (
                  <tr key={q.id} className="border-b last:border-0">
                    <td className="py-2 px-4 font-medium">{q.question_number}번</td>
                    <td className="py-2 px-4 text-gray-600 hidden sm:table-cell max-w-xs truncate">{q.question_text}</td>
                    <td className="py-2 px-4 text-right">
                      <Badge className={`text-xs ${
                        q.wrongRate >= 70 ? "bg-red-100 text-red-700"
                        : q.wrongRate >= 40 ? "bg-orange-100 text-orange-700"
                        : "bg-green-100 text-green-700"
                      }`}>
                        {q.wrongRate}%
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
