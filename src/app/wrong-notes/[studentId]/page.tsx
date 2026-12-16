export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { XCircle, BookOpen, ChevronLeft } from "lucide-react";

export default async function WrongNotesPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ exam?: string }>;
}) {
  const { studentId } = await params;
  const { exam: selectedExamId } = await searchParams;
  const supabase = await createClient();

  const { data: student } = await supabase
    .from("students")
    .select("*")
    .eq("id", studentId)
    .single();

  if (!student) notFound();

  const { data: submissions } = await supabase
    .from("submissions")
    .select("id, exam_id, submitted_at, exams(title, exam_date)")
    .eq("student_id", studentId)
    .order("submitted_at", { ascending: false });

  const submissionIds = (submissions || []).map((s: any) => s.id);

  const { data: wrongAnswers } =
    submissionIds.length > 0
      ? await supabase
          .from("submission_answers")
          .select("*, questions(*, vocabulary_items(*))")
          .in("submission_id", submissionIds)
          .eq("is_correct", false)
      : { data: [] };

  const regularWrong = (wrongAnswers || []).filter(
    (a: any) => a.questions && a.questions.question_type === "multiple_choice"
  );

  const submissionMap = Object.fromEntries(
    (submissions || []).map((s: any) => [s.id, s])
  );

  const byExam: Record<string, { examTitle: string; examDate: string; answers: any[] }> = {};
  regularWrong.forEach((a: any) => {
    const sub = submissionMap[a.submission_id];
    if (!sub) return;
    const examId = sub.exam_id;
    const examTitle = (sub.exams as any)?.title || "알 수 없는 시험";
    const examDate = (sub.exams as any)?.exam_date || "";
    if (!byExam[examId]) {
      byExam[examId] = { examTitle, examDate, answers: [] };
    }
    byExam[examId].answers.push(a);
  });

  const examEntries = Object.entries(byExam);
  const filteredEntries = selectedExamId
    ? examEntries.filter(([id]) => id === selectedExamId)
    : examEntries;

  const base = `/wrong-notes/${studentId}`;

  return (
    <div className="min-h-screen flex flex-col wk-canvas selection:bg-[#111113] selection:text-white">
      <SiteNav active="mypage" />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-9 space-y-6">
        {/* Bento Header */}
        <section className="bg-white rounded-[26px] border border-[#E5E7EB] p-6 sm:p-7 shadow-[0_6px_24px_-16px_rgba(17,17,19,0.1)] space-y-3">
          <Link
            href="/student"
            className="inline-flex items-center gap-1 text-[12px] font-bold text-[#52525B] hover:text-[#111113] bg-[#F4F5F7] px-3 py-1 rounded-full transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> 마이페이지로 돌아가기
          </Link>
          <div className="flex items-center gap-2.5 pt-1">
            <XCircle className="w-6 h-6 text-[#E11D48]" />
            <h1 className="text-[24px] sm:text-[28px] font-black text-[#111113] tracking-tight">
              문제 오답 아카이브
            </h1>
          </div>
          <p className="text-[13.5px] text-[#52525B]">
            <span className="text-[#111113] font-extrabold">
              {(student as any).nickname || student.name}
            </span>{" "}
            학생의 시험별 틀린 문제 복습 노트입니다.
          </p>
        </section>

        {/* Exam Filter Tabs */}
        {examEntries.length > 0 && (
          <div className="overflow-x-auto no-scrollbar">
            <div className="flex gap-2 pb-1" style={{ minWidth: "max-content" }}>
              <Link
                href={base}
                className={`px-4 py-2 rounded-full text-[12.5px] font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  !selectedExamId
                    ? "bg-[#111113] text-white shadow-xs"
                    : "bg-white text-[#52525B] border border-[#E5E7EB] hover:border-[#111113]"
                }`}
              >
                <span>전체보기</span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full font-mono wk-nums ${
                    !selectedExamId ? "bg-white/20 text-white" : "bg-[#F4F5F7] text-[#52525B]"
                  }`}
                >
                  {regularWrong.length}
                </span>
              </Link>

              {examEntries.map(([examId, { examTitle, answers }]) => {
                const isActive = selectedExamId === examId;
                return (
                  <Link
                    key={examId}
                    href={`${base}?exam=${examId}`}
                    className={`px-4 py-2 rounded-full text-[12.5px] font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                      isActive
                        ? "bg-[#111113] text-white shadow-xs"
                        : "bg-white text-[#52525B] border border-[#E5E7EB] hover:border-[#111113]"
                    }`}
                  >
                    <span>{examTitle}</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-full font-mono wk-nums ${
                        isActive ? "bg-white/20 text-white" : "bg-[#F4F5F7] text-[#52525B]"
                      }`}
                    >
                      {answers.length}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Wrong Questions List */}
        {filteredEntries.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-[24px] border border-[#E5E7EB] p-8">
            <BookOpen className="w-11 h-11 mx-auto mb-3 text-[#059669]" />
            <p className="text-[15px] font-extrabold text-[#111113] mb-1">틀린 문제가 없습니다!</p>
            <p className="text-[13px] text-[#71717A]">모든 문제를 훌륭하게 해결했습니다.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {filteredEntries.map(([examId, { examTitle, examDate, answers }]) => (
              <div key={examId} className="space-y-3.5">
                {!selectedExamId && (
                  <div>
                    <h2 className="text-[17px] font-black text-[#111113] tracking-tight">
                      {examTitle}
                    </h2>
                    <p className="text-[12px] text-[#71717A] mt-0.5 flex items-center gap-2 wk-nums">
                      <span>
                        {examDate
                          ? new Date(examDate).toLocaleDateString("ko-KR", {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            })
                          : ""}
                      </span>
                      <span className="text-[#E11D48] font-bold font-mono">
                        · {answers.length}개 오답
                      </span>
                    </p>
                  </div>
                )}
                {selectedExamId && (
                  <p className="text-[13px] text-[#71717A] flex items-center gap-2 wk-nums">
                    <span>
                      {examDate
                        ? new Date(examDate).toLocaleDateString("ko-KR", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })
                        : ""}
                    </span>
                    <span className="text-[#E11D48] font-bold font-mono">
                      · {answers.length}개 오답
                    </span>
                  </p>
                )}

                <div className="space-y-3">
                  {answers.map((answer: any) => {
                    const q = answer.questions;
                    return (
                      <div
                        key={answer.id}
                        className="bg-white rounded-[22px] p-5 border border-[#E5E7EB] shadow-[0_2px_10px_-6px_rgba(17,17,19,0.06)]"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 mt-0.5">
                            <XCircle className="w-5 h-5 text-[#E11D48]" />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              <span className="text-[13px] font-black text-[#111113] font-mono wk-nums">
                                {q.question_number}번
                              </span>
                              <span className="text-[10.5px] px-2.5 py-0.5 rounded-full font-bold bg-[#F4F5F7] text-[#3F3F46] border border-[#E5E7EB]">
                                {q.question_type === "multiple_choice" ? "객관식" : "주관식"}
                              </span>
                              <span className="text-[11px] text-[#71717A] font-mono wk-nums">
                                {q.points}점
                              </span>
                            </div>

                            <p className="text-[14.5px] text-[#111113] font-medium whitespace-pre-line leading-relaxed mb-3.5">
                              {q.question_text}
                            </p>

                            {q.question_type === "multiple_choice" && (
                              <div className="space-y-1.5 mb-3.5">
                                {[1, 2, 3, 4, 5].map((n: number) => {
                                  const opt = q[`option_${n}`];
                                  if (!opt) return null;
                                  const isCorrect = q.correct_answer === String(n);
                                  const isWrong = answer.student_answer === String(n) && !isCorrect;
                                  return (
                                    <div
                                      key={n}
                                      className={`text-[13px] px-3.5 py-2 rounded-xl border transition-all ${
                                        isCorrect
                                          ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] font-bold"
                                          : isWrong
                                          ? "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3] line-through font-medium"
                                          : "bg-[#F8F9FA] text-[#3F3F46] border-[#ECEEF2]"
                                      }`}
                                    >
                                      {n}. {opt}
                                      {isCorrect ? " ✓ (정답)" : isWrong ? " ✕ (제출 답안)" : ""}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            <div className="flex flex-wrap gap-4 text-[13px] pt-1">
                              <span className="flex items-center gap-1.5">
                                <span className="text-[#71717A]">정답:</span>
                                <span className="font-extrabold text-[#059669] font-mono">
                                  {q.correct_answer}
                                </span>
                              </span>
                              <span className="flex items-center gap-1.5">
                                <span className="text-[#71717A]">내 답:</span>
                                <span className="font-extrabold text-[#E11D48] font-mono">
                                  {answer.student_answer || "(미응답)"}
                                </span>
                              </span>
                            </div>

                            {q.explanation && (
                              <div className="mt-3.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-2xl p-4">
                                <p className="text-[11.5px] font-black text-[#111113] mb-1">
                                  해설
                                </p>
                                <p className="text-[13px] text-[#3F3F46] whitespace-pre-line leading-relaxed">
                                  {q.explanation}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
