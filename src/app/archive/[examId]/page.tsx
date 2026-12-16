export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { BookmarkButton } from "@/components/BookmarkButton";
import { CheckCircle, XCircle, Trophy, ChevronLeft } from "lucide-react";

export default async function ArchiveExamPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const { examId } = await params;
  const cookieStore = await cookies();
  const studentId = cookieStore.get("student_id")?.value;

  const supabase = await createClient();

  const { data: exam } = await supabase
    .from("exams")
    .select("*")
    .eq("id", examId)
    .eq("is_published", true)
    .single();

  if (!exam) notFound();

  const { data: questions } = await supabase
    .from("questions")
    .select("*, vocabulary_items(*)")
    .eq("exam_id", examId)
    .order("question_number", { ascending: true });

  const { data: allSubs } = await supabase
    .from("submissions")
    .select("percentage")
    .eq("exam_id", examId);

  const scores = (allSubs || []).map((s) => s.percentage);
  const stats = {
    count: scores.length,
    avg: scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
    max: scores.length > 0 ? Math.max(...scores) : 0,
  };

  const { data: answerStats } = await supabase
    .from("submission_answers")
    .select("question_id, is_correct");

  const wrongRateMap: Record<string, number> = {};
  if (answerStats) {
    const m: Record<string, { t: number; w: number }> = {};
    for (const a of answerStats) {
      if (!m[a.question_id]) m[a.question_id] = { t: 0, w: 0 };
      m[a.question_id].t++;
      if (!a.is_correct) m[a.question_id].w++;
    }
    for (const [id, c] of Object.entries(m)) {
      wrongRateMap[id] = Math.round((c.w / c.t) * 100);
    }
  }

  let mySubmission: any = null;
  let myAnswerMap: Record<string, { student_answer: string; is_correct: boolean }> = {};
  let bookmarkedIds = new Set<string>();

  if (studentId) {
    const { data: sub } = await supabase
      .from("submissions")
      .select("id, score, total_points, percentage, rank")
      .eq("exam_id", examId)
      .eq("student_id", studentId)
      .maybeSingle();

    if (sub) {
      mySubmission = sub;
      const [{ data: answers }, { data: bookmarks }] = await Promise.all([
        supabase.from("submission_answers").select("question_id, student_answer, is_correct").eq("submission_id", sub.id),
        supabase.from("question_bookmarks").select("question_id").eq("submission_id", sub.id),
      ]);
      for (const a of answers || []) myAnswerMap[a.question_id] = { student_answer: a.student_answer, is_correct: a.is_correct };
      bookmarkedIds = new Set((bookmarks || []).map((b: any) => b.question_id));
    }
  }

  return (
    <div className="min-h-screen flex flex-col y2k-bg">
      <SiteNav active="archive" />

      {/* 헤더 */}
      <section className="relative overflow-hidden border-b border-gray-100">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[-50%] right-[-10%] w-[400px] h-[400px] rounded-full bg-cyan-500/8 blur-[100px]" />
        </div>
        <div className="relative max-w-3xl mx-auto px-5 py-8">
          <Link href="/archive" className="inline-flex items-center gap-1 text-[12px] text-gray-400 hover:text-gray-500 transition-colors mb-3">
            <ChevronLeft className="w-3.5 h-3.5" /> 시험 아카이브
          </Link>
          <h1 className="text-[20px] font-black text-gray-900">{exam.title}</h1>
          <p className="text-[13px] text-gray-400 mt-0.5">
            {new Date(exam.exam_date).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
          </p>

          {/* 통계 */}
          <div className="grid grid-cols-3 gap-3 mt-5">
            {[
              { label: "응시 인원", value: `${stats.count}명` },
              { label: "평균 점수", value: `${stats.avg}점` },
              { label: "최고 점수", value: `${stats.max}점` },
            ].map((s) => (
              <div key={s.label} className="y2k-glass rounded-2xl py-3.5 text-center">
                <p className="text-[20px] font-black y2k-gradient-text">{s.value}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <main className="flex-1 max-w-3xl mx-auto w-full px-5 py-7 space-y-4">
        {/* 내 점수 */}
        {mySubmission && (
          <div className="y2k-gradient-border-2xl">
            <div className="bg-white rounded-[calc(1.25rem-1px)] px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[13px] font-bold text-gray-600">내 점수</p>
                {mySubmission.rank && (
                  <p className="text-[12px] text-gray-400 mt-0.5">전체 {mySubmission.rank}위</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-[30px] font-black y2k-gradient-text leading-none">{mySubmission.score}</p>
                <p className="text-[12px] text-gray-400 mt-0.5">{mySubmission.percentage}%</p>
              </div>
            </div>
          </div>
        )}

        {!studentId && (
          <div className="y2k-glass rounded-2xl py-4 text-center border border-dashed border-gray-200">
            <p className="text-[13px] text-gray-400">
              <Link href={`/login?redirect=/archive/${examId}`} className="y2k-gradient-text font-bold">
                로그인
              </Link>
              <span className="ml-1">하면 내 점수와 오답을 확인할 수 있어요.</span>
            </p>
          </div>
        )}

        {studentId && !mySubmission && (
          <div className="y2k-glass rounded-2xl py-4 text-center border border-dashed border-gray-200">
            <p className="text-[13px] text-gray-400">이 시험에 응시한 기록이 없습니다.</p>
          </div>
        )}

        {/* 문제 목록 */}
        <div>
          <div className="flex items-center gap-2 mb-4 mt-2">
            <Trophy className="w-4 h-4 text-yellow-400" />
            <h2 className="text-[15px] font-black text-gray-900">문제 및 해설</h2>
          </div>

          <div className="space-y-3">
            {(questions || []).map((q: any) => {
              const myA = myAnswerMap[q.id];
              const isBookmarked = bookmarkedIds.has(q.id);
              const wrongRate = wrongRateMap[q.id];

              return (
                <div
                  key={q.id}
                  className={`y2k-glass rounded-2xl p-4 border transition-all ${
                    myA
                      ? myA.is_correct
                        ? "border-green-500/20 bg-green-500/[0.03]"
                        : "border-red-500/20 bg-red-500/[0.03]"
                      : "border-white/8"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* 정오 아이콘 or 번호 */}
                    <div className="flex-shrink-0 mt-0.5">
                      {myA ? (
                        myA.is_correct
                          ? <CheckCircle className="w-5 h-5 text-green-400" />
                          : <XCircle className="w-5 h-5 text-red-400" />
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-gray-100 text-[11px] font-black text-gray-400 flex items-center justify-center">
                          {q.question_number}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      {/* 메타 */}
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        {!myA && <span className="text-[12px] font-bold text-gray-400">{q.question_number}번</span>}
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                          q.question_type === "multiple_choice"
                            ? "bg-cyan-500/15 text-cyan-400"
                            : q.question_type === "vocabulary"
                            ? "bg-violet-500/15 text-violet-400"
                            : "bg-emerald-500/15 text-emerald-400"
                        }`}>
                          {q.question_type === "multiple_choice" ? "객관식" : q.question_type === "vocabulary" ? "단어" : "주관식"}
                        </span>
                        <span className="text-[11px] text-gray-300">{q.points}점</span>
                        {wrongRate != null && (
                          <span className={`text-[11px] font-bold ${
                            wrongRate >= 60 ? "text-red-400" : wrongRate >= 30 ? "text-orange-400" : "text-gray-300"
                          }`}>
                            오답률 {wrongRate}%
                          </span>
                        )}
                      </div>

                      {/* 문제 내용 */}
                      <p className="text-[14px] text-gray-700 whitespace-pre-line leading-relaxed mb-2.5">
                        {q.question_text}
                      </p>

                      {/* 객관식 보기 */}
                      {q.question_type === "multiple_choice" && (
                        <div className="space-y-1 mb-2.5">
                          {[1, 2, 3, 4, 5].map((n) => {
                            const opt = q[`option_${n}`];
                            if (!opt) return null;
                            const isCorrect = q.correct_answer === String(n);
                            const isWrong = myA && !myA.is_correct && myA.student_answer === String(n);
                            return (
                              <p key={n} className={`text-[12px] px-2.5 py-1.5 rounded-lg ${
                                isCorrect
                                  ? "bg-green-500/15 text-green-300 font-bold"
                                  : isWrong
                                  ? "bg-red-500/15 text-red-300 line-through"
                                  : "text-gray-400"
                              }`}>
                                {n}. {opt}{isCorrect ? " ✓" : ""}
                              </p>
                            );
                          })}
                        </div>
                      )}

                      {/* 단어 목록 */}
                      {q.question_type === "vocabulary" && q.vocabulary_items?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-2.5">
                          {q.vocabulary_items.map((v: any) => (
                            <span key={v.id} className="text-[12px] bg-violet-500/15 text-violet-300 px-2.5 py-1 rounded-full">
                              {v.word} — {v.meaning}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* 정답 / 내 답 */}
                      <div className="flex flex-wrap gap-3 text-[12px]">
                        <span>
                          <span className="text-gray-400">정답 </span>
                          <span className="font-bold text-green-400">{q.correct_answer}</span>
                        </span>
                        {myA && !myA.is_correct && (
                          <span>
                            <span className="text-gray-400">내 답 </span>
                            <span className="font-bold text-red-400">{myA.student_answer || "(미응답)"}</span>
                          </span>
                        )}
                      </div>

                      {/* 해설 */}
                      {q.explanation && (
                        <div className="mt-2.5 bg-violet-500/10 border border-violet-500/20 rounded-xl px-3 py-2.5">
                          <p className="text-[11px] font-bold text-violet-400 mb-1">해설</p>
                          <p className="text-[12px] text-gray-500 whitespace-pre-line leading-relaxed">{q.explanation}</p>
                        </div>
                      )}
                    </div>

                    {/* 북마크 */}
                    {mySubmission && (
                      <div className="flex-shrink-0">
                        <BookmarkButton
                          submissionId={mySubmission.id}
                          questionId={q.id}
                          initialBookmarked={isBookmarked}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
