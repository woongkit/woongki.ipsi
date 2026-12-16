export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookMarked } from "lucide-react";

export default async function VocabNotesPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  const supabase = await createClient();

  const { data: student } = await supabase
    .from("students")
    .select("*")
    .eq("id", studentId)
    .single();

  if (!student) notFound();

  // 단어 오답 가져오기
  const { data: wrongAnswers } = await supabase
    .from("submission_answers")
    .select("*, questions(*, vocabulary_items(*)), submissions(*, exams(title, exam_date))")
    .eq("is_correct", false)
    .eq("submissions.student_id", studentId)
    .eq("questions.question_type", "vocabulary")
    .not("questions", "is", null)
    .order("submissions(submitted_at)", { ascending: false });

  // 시험별 그룹핑
  const byExam: Record<string, { examTitle: string; examDate: string; answers: any[] }> = {};
  (wrongAnswers || []).forEach((a: any) => {
    if (a.questions?.question_type !== "vocabulary") return;
    const examId = a.submissions?.exam_id;
    const examTitle = a.submissions?.exams?.title || "알 수 없는 시험";
    const examDate = a.submissions?.exams?.exam_date || "";
    if (!byExam[examId]) {
      byExam[examId] = { examTitle, examDate, answers: [] };
    }
    byExam[examId].answers.push(a);
  });

  // 전체 틀린 단어 목록 (중복 제거)
  const allWrongWords = new Map<string, { word: string; meaning: string; count: number }>();
  (wrongAnswers || []).forEach((a: any) => {
    const q = a.questions;
    if (!q?.vocabulary_items) return;
    q.vocabulary_items.forEach((v: any) => {
      const key = v.word.toLowerCase();
      if (allWrongWords.has(key)) {
        allWrongWords.get(key)!.count++;
      } else {
        allWrongWords.set(key, { word: v.word, meaning: v.meaning, count: 1 });
      }
    });
  });

  const sortedWrongWords = Array.from(allWrongWords.values()).sort(
    (a, b) => b.count - a.count
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookMarked className="w-5 h-5 text-purple-500" />
            <div>
              <h1 className="text-base font-bold text-gray-800">단어 오답 노트</h1>
              <p className="text-xs text-gray-500">{student.name}님</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href={`/wrong-notes/${studentId}`}>
              <Button variant="outline" size="sm">문제 오답 노트</Button>
            </Link>
            <Link href="/">
              <Button variant="outline" size="sm">홈</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {sortedWrongWords.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <BookMarked className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>틀린 단어가 없습니다! 완벽해요!</p>
          </div>
        ) : (
          <>
            {/* 자주 틀리는 단어 요약 */}
            <div>
              <h2 className="font-semibold text-gray-700 mb-3">
                틀린 단어 모음
                <span className="text-gray-400 font-normal text-sm ml-2">
                  ({sortedWrongWords.length}개)
                </span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {sortedWrongWords.map(({ word, meaning, count }) => (
                  <Card
                    key={word}
                    className={`${count > 1 ? "border-red-200 bg-red-50" : "border-gray-200"}`}
                  >
                    <CardContent className="py-3 px-3 text-center">
                      <p className="font-bold text-gray-800">{word}</p>
                      <p className="text-sm text-gray-600 mt-1">{meaning}</p>
                      {count > 1 && (
                        <Badge className="mt-1 bg-red-100 text-red-600 text-xs">
                          {count}회 틀림
                        </Badge>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* 시험별 상세 */}
            {Object.entries(byExam).map(([examId, { examTitle, examDate, answers }]) => (
              <div key={examId}>
                <h2 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  {examTitle}
                  <span className="text-xs text-gray-400 font-normal">
                    {new Date(examDate).toLocaleDateString("ko-KR")}
                  </span>
                </h2>
                <div className="space-y-2">
                  {answers.map((answer: any) => {
                    const q = answer.questions;
                    return (
                      <Card key={answer.id} className="border-purple-100">
                        <CardContent className="py-3 px-4">
                          <p className="text-xs text-gray-500 mb-2">{q.question_text}</p>
                          <p className="text-xs text-gray-500 mb-2">내 답: {answer.student_answer || "(미응답)"} → 정답: {q.correct_answer}</p>
                          {q.vocabulary_items && q.vocabulary_items.length > 0 && (
                            <div className="grid grid-cols-2 gap-2">
                              {q.vocabulary_items.map((v: any) => (
                                <div key={v.id} className="text-sm bg-purple-50 rounded px-2 py-1">
                                  <span className="font-medium text-purple-800">{v.word}</span>
                                  <span className="text-gray-400"> — </span>
                                  <span className="text-gray-600">{v.meaning}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
