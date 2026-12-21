export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { normalizeClassName } from "@/lib/classes";
import {
  CIRCLED_NUMS,
  getOmrExamSet,
  type OmrQuestionResult,
  type OmrSubmissionRow,
} from "@/lib/omr-sets";
import { XCircle, BookOpen, ChevronLeft } from "lucide-react";

function getAdminDb() {
  return createSupabaseAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

interface UnifiedWrongItem {
  id: string;
  sourceKind: "exam" | "omr";
  questionNumber: number;
  typeLabel: string;
  points: number;
  sourceMeta?: string;
  questionText?: string;
  options?: Array<{ num: number; text: string }>;
  correctAnswer: string;
  studentAnswer: string;
  explanation?: string;
}

interface UnifiedExamGroup {
  examId: string;
  examTitle: string;
  examDate: string;
  sourceKind: "exam" | "omr";
  scoreMeta?: string;
  answers: UnifiedWrongItem[];
}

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
  const adminDb = getAdminDb();

  const { data: student } = await supabase
    .from("students")
    .select("*")
    .eq("id", studentId)
    .single();

  if (!student) notFound();

  const studentClass = normalizeClassName(student.class_name);

  const [{ data: submissions }, { data: omrRows }] = await Promise.all([
    supabase
      .from("submissions")
      .select("id, exam_id, submitted_at, exams(title, exam_date)")
      .eq("student_id", studentId)
      .order("submitted_at", { ascending: false }),
    adminDb
      .from("omr_submissions")
      .select("*")
      .eq("student_name", student.name)
      .order("submitted_at", { ascending: false }),
  ]);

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

  const groupMap = new Map<string, UnifiedExamGroup>();

  // 1) 기존 시험(exams/submissions) 오답 병합
  regularWrong.forEach((a: any) => {
    const sub = submissionMap[a.submission_id];
    if (!sub) return;
    const examId = sub.exam_id;
    const examTitle = (sub.exams as any)?.title || "알 수 없는 시험";
    const examDate = (sub.exams as any)?.exam_date || sub.submitted_at || "";
    const q = a.questions;

    if (!groupMap.has(examId)) {
      groupMap.set(examId, {
        examId,
        examTitle,
        examDate,
        sourceKind: "exam",
        answers: [],
      });
    }

    const opts: Array<{ num: number; text: string }> = [];
    for (const n of [1, 2, 3, 4, 5]) {
      if (q[`option_${n}`]) opts.push({ num: n, text: q[`option_${n}`] });
    }

    groupMap.get(examId)!.answers.push({
      id: a.id,
      sourceKind: "exam",
      questionNumber: Number(q.question_number || 0),
      typeLabel: q.question_type === "multiple_choice" ? "객관식" : "주관식",
      points: Number(q.points || 0),
      questionText: q.question_text || "",
      options: opts,
      correctAnswer: String(q.correct_answer || ""),
      studentAnswer: a.student_answer ? String(a.student_answer) : "(미응답)",
      explanation: q.explanation || "",
    });
  });

  // 2) 실시간 OMR (omr_submissions) 오답 병합
  const rawOmr = (omrRows || []) as OmrSubmissionRow[];
  const exactClassOmr = rawOmr.filter((s) => normalizeClassName(s.class_name) === studentClass);
  const matchedOmr = exactClassOmr.length > 0 ? exactClassOmr : rawOmr;

  // 시험 세트 + 범위당 최신 제출본 1건만 유지
  const latestOmrByScope = new Map<string, OmrSubmissionRow>();
  for (const sub of matchedOmr) {
    const scopeKey = `${sub.exam_key}::${sub.scope_label || "전체"}`;
    if (!latestOmrByScope.has(scopeKey)) {
      latestOmrByScope.set(scopeKey, sub);
    }
  }

  for (const sub of latestOmrByScope.values()) {
    const examSet = getOmrExamSet(sub.exam_key);
    const qByNum = new Map((examSet?.questions || []).map((q) => [q.num, q]));

    const results: OmrQuestionResult[] = Array.isArray(sub.question_results)
      ? sub.question_results
      : [];
    const wrongResults = results.filter((r) => !r.isCorrect);

    const items: UnifiedWrongItem[] = [];
    if (wrongResults.length > 0) {
      for (const r of wrongResults) {
        const meta = qByNum.get(r.num);
        const src = [meta?.unit, r.day || meta?.day, r.source || meta?.source]
          .filter(Boolean)
          .join(" · ");
        items.push({
          id: `omr-${sub.id}-${r.num}`,
          sourceKind: "omr",
          questionNumber: r.num,
          typeLabel: r.type || meta?.type || "실전 OMR",
          points: Number(r.points || meta?.points || 1),
          sourceMeta: src || undefined,
          correctAnswer: CIRCLED_NUMS[r.correctAnswer] || String(r.correctAnswer),
          studentAnswer: r.studentAnswer
            ? CIRCLED_NUMS[r.studentAnswer] || String(r.studentAnswer)
            : "(미응답)",
          explanation: meta?.rationale || "",
        });
      }
    } else if (Array.isArray(sub.wrong_numbers) && sub.wrong_numbers.length > 0) {
      for (const num of sub.wrong_numbers) {
        const meta = qByNum.get(num);
        const stuAns = sub.answers?.[String(num)];
        const src = [meta?.unit, meta?.day, meta?.source].filter(Boolean).join(" · ");
        items.push({
          id: `omr-${sub.id}-${num}`,
          sourceKind: "omr",
          questionNumber: num,
          typeLabel: meta?.type || "실전 OMR",
          points: Number(meta?.points || 1),
          sourceMeta: src || undefined,
          correctAnswer: meta?.answer ? CIRCLED_NUMS[meta.answer] || String(meta.answer) : "-",
          studentAnswer: stuAns ? CIRCLED_NUMS[stuAns] || String(stuAns) : "(미응답)",
          explanation: meta?.rationale || "",
        });
      }
    }

    if (items.length === 0) continue;

    items.sort((a, b) => a.questionNumber - b.questionNumber);
    const examId = `omr-${sub.id}`;
    const scopePart = sub.scope_label && sub.scope_label !== "전체" ? ` (${sub.scope_label})` : "";
    groupMap.set(examId, {
      examId,
      examTitle: `${sub.exam_title}${scopePart}`,
      examDate: sub.submitted_at,
      sourceKind: "omr",
      scoreMeta: `${sub.score}/${sub.max_score}점 (${sub.correct_count}/${sub.total_questions}문항)`,
      answers: items,
    });
  }

  // 각 그룹 내 문항 번호순 정렬 + 시험 최신순 정렬
  const examEntries = Array.from(groupMap.values())
    .map((g) => ({
      ...g,
      answers: [...g.answers].sort((a, b) => a.questionNumber - b.questionNumber),
    }))
    .sort((a, b) => b.examDate.localeCompare(a.examDate));

  const totalWrongCount = examEntries.reduce((acc, g) => acc + g.answers.length, 0);
  const filteredEntries = selectedExamId
    ? examEntries.filter((g) => g.examId === selectedExamId)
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
            학생의 정규 시험 및 실시간 OMR 틀린 문제 복습 노트입니다.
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
                  className={`text-[11px] px-1.5 py-0.5 rounded-full wk-nums ${
                    !selectedExamId ? "bg-white/20 text-white" : "bg-[#F4F5F7] text-[#52525B]"
                  }`}
                >
                  {totalWrongCount}
                </span>
              </Link>

              {examEntries.map((group) => {
                const isActive = selectedExamId === group.examId;
                return (
                  <Link
                    key={group.examId}
                    href={`${base}?exam=${encodeURIComponent(group.examId)}`}
                    className={`px-4 py-2 rounded-full text-[12.5px] font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                      isActive
                        ? "bg-[#111113] text-white shadow-xs"
                        : "bg-white text-[#52525B] border border-[#E5E7EB] hover:border-[#111113]"
                    }`}
                  >
                    <span>{group.examTitle}</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-full wk-nums ${
                        isActive ? "bg-white/20 text-white" : "bg-[#F4F5F7] text-[#52525B]"
                      }`}
                    >
                      {group.answers.length}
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
            {filteredEntries.map((group) => (
              <div key={group.examId} className="space-y-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {group.sourceKind === "omr" && (
                      <span className="px-2 py-0.5 bg-[#111113] text-white text-[10.5px] font-bold rounded">
                        실시간 OMR
                      </span>
                    )}
                    {!selectedExamId && (
                      <h2 className="text-[17px] font-black text-[#111113] tracking-tight">
                        {group.examTitle}
                      </h2>
                    )}
                  </div>
                  <p className="text-[12.5px] text-[#71717A] mt-1 flex flex-wrap items-center gap-2 wk-nums">
                    <span>
                      {group.examDate
                        ? new Date(group.examDate).toLocaleDateString("ko-KR", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })
                        : ""}
                    </span>
                    {group.scoreMeta && (
                      <span className="font-bold text-[#111113]">· {group.scoreMeta}</span>
                    )}
                    <span className="text-[#E11D48] font-bold">
                      · {group.answers.length}개 오답
                    </span>
                  </p>
                </div>

                <div className="space-y-3">
                  {group.answers.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-[22px] p-5 border border-[#E5E7EB] shadow-[0_2px_10px_-6px_rgba(17,17,19,0.06)]"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 mt-0.5">
                          <XCircle className="w-5 h-5 text-[#E11D48]" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <span className="text-[14px] font-black text-[#111113] wk-nums">
                              {String(item.questionNumber).padStart(2, "0")}번
                            </span>
                            <span className="text-[10.5px] px-2.5 py-0.5 rounded-full font-bold bg-[#F4F5F7] text-[#3F3F46] border border-[#E5E7EB]">
                              {item.typeLabel}
                            </span>
                            {item.points > 0 && (
                              <span className="text-[11px] text-[#71717A] font-semibold wk-nums">
                                {item.points}점
                              </span>
                            )}
                            {item.sourceMeta && (
                              <span className="text-[11px] text-[#71717A] font-medium">
                                · {item.sourceMeta}
                              </span>
                            )}
                          </div>

                          {item.questionText && (
                            <p className="text-[14.5px] text-[#111113] font-medium whitespace-pre-line leading-relaxed mb-3.5">
                              {item.questionText}
                            </p>
                          )}

                          {item.options && item.options.length > 0 && (
                            <div className="space-y-1.5 mb-3.5">
                              {item.options.map((opt) => {
                                const isCorrect = item.correctAnswer === String(opt.num);
                                const isWrong = item.studentAnswer === String(opt.num) && !isCorrect;
                                return (
                                  <div
                                    key={opt.num}
                                    className={`text-[13px] px-3.5 py-2 rounded-xl border transition-all ${
                                      isCorrect
                                        ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] font-bold"
                                        : isWrong
                                        ? "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3] line-through font-medium"
                                        : "bg-[#F8F9FA] text-[#3F3F46] border-[#ECEEF2]"
                                    }`}
                                  >
                                    {opt.num}. {opt.text}
                                    {isCorrect ? " ✓ (정답)" : isWrong ? " ✕ (제출 답안)" : ""}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-4 text-[13px] pt-1">
                            <span className="flex items-center gap-1.5">
                              <span className="text-[#71717A]">내 답:</span>
                              <span className="font-extrabold text-[#E11D48]">
                                {item.studentAnswer}
                              </span>
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="text-[#71717A]">정답:</span>
                              <span className="font-extrabold text-[#059669]">
                                {item.correctAnswer}
                              </span>
                            </span>
                          </div>

                          {item.explanation && (
                            <div className="mt-3.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-2xl p-4">
                              <p className="text-[11.5px] font-black text-[#111113] mb-1">
                                핵심 해설
                              </p>
                              <p className="text-[13px] text-[#3F3F46] whitespace-pre-line leading-relaxed">
                                {item.explanation}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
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
