export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { LogoutButton } from "./LogoutButton";
import { ProfileEdit } from "./ProfileEdit";
import { User, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { ScoreTrendChart } from "@/components/ScoreTrendChart";
import { normalizeClassName } from "@/lib/classes";
import { getOmrShortLabel, type OmrSubmissionRow } from "@/lib/omr-sets";

function getAdminDb() {
  return createSupabaseAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export default async function StudentPage() {
  const cookieStore = await cookies();
  const studentId = cookieStore.get("student_id")?.value;

  if (!studentId) redirect("/login?redirect=/student");

  const supabase = await createClient();
  const adminDb = getAdminDb();

  const { data: student } = await supabase
    .from("students")
    .select("name, class_name, nickname, avatar_url")
    .eq("id", studentId)
    .single();

  if (!student) redirect("/login?redirect=/student");

  const studentClass = normalizeClassName(student.class_name);

  const [
    { data: byId },
    { data: byName },
    { data: omrRows },
    { data: qrVocabRows },
    { data: legacyVocabWrongs },
  ] = await Promise.all([
    supabase
      .from("submissions")
      .select("*, exams(title, exam_date, is_published, type)")
      .eq("student_id", studentId),
    supabase
      .from("submissions")
      .select("*, exams(title, exam_date, is_published, type)")
      .is("student_id", null)
      .eq("student_name", student.name),
    adminDb
      .from("omr_submissions")
      .select("*")
      .eq("student_name", student.name)
      .order("submitted_at", { ascending: false }),
    adminDb
      .from("vocab_check_submissions")
      .select("id, session_id, class_name, wrong_numbers, submitted_at")
      .eq("student_name", student.name)
      .order("submitted_at", { ascending: false }),
    supabase
      .from("student_vocab_wrongs")
      .select("id")
      .eq("student_id", studentId),
  ]);

  // 실시간 OMR 제출 (같은 반 우선 + 범위별 최신 1건)
  const rawOmr = (omrRows || []) as OmrSubmissionRow[];
  const exactOmr = rawOmr.filter((s) => normalizeClassName(s.class_name) === studentClass);
  const matchedOmr = exactOmr.length > 0 ? exactOmr : rawOmr;
  const latestOmrMap = new Map<string, OmrSubmissionRow>();
  for (const s of matchedOmr) {
    const k = `${s.exam_key}::${s.scope_label || "전체"}`;
    if (!latestOmrMap.has(k)) latestOmrMap.set(k, s);
  }
  const omrSubmissions = Array.from(latestOmrMap.values());
  const omrWrongCount = omrSubmissions.reduce((acc, s) => acc + Number(s.wrong_count || 0), 0);

  // QR 단어 오답 건수 (세션별 최신 1건)
  const rawQr = (qrVocabRows || []) as Array<{
    id: string;
    session_id: string;
    class_name: string;
    wrong_numbers: number[] | null;
    submitted_at: string;
  }>;
  const exactQr = rawQr.filter((s) => normalizeClassName(s.class_name) === studentClass);
  const matchedQr = exactQr.length > 0 ? exactQr : rawQr;
  const latestQrMap = new Map<string, (typeof matchedQr)[number]>();
  for (const s of matchedQr) {
    if (!latestQrMap.has(s.session_id)) latestQrMap.set(s.session_id, s);
  }
  const qrVocabWrongCount = Array.from(latestQrMap.values()).reduce(
    (acc, s) => acc + (Array.isArray(s.wrong_numbers) ? new Set(s.wrong_numbers).size : 0),
    0
  );
  const totalVocabWrongCount = (legacyVocabWrongs?.length || 0) + qrVocabWrongCount;

  const seen = new Set<string>();
  const allSubmissions = [...(byId || []), ...(byName || [])]
    .filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    })
    .sort(
      (a, b) =>
        new Date(b.submitted_at ?? b.created_at).getTime() -
        new Date(a.submitted_at ?? a.created_at).getTime()
    );

  const submissions = allSubmissions.filter((s: any) => (s.exams as any)?.type !== "homework");
  const homeworkSubmissions = allSubmissions.filter((s: any) => (s.exams as any)?.type === "homework");

  const toDateLabel = (d: string) =>
    new Date(d).toLocaleDateString("ko-KR", { month: "short", day: "numeric" });

  const chartBaseSubs = [...submissions]
    .filter((s: any) => s.exams?.is_published && s.exams?.exam_date)
    .sort((a: any, b: any) => new Date(a.exams.exam_date).getTime() - new Date(b.exams.exam_date).getTime());

  const chartExamIds = [...new Set(chartBaseSubs.map((s: any) => s.exam_id).filter(Boolean))];
  const examAvgMap = new Map<string, number>();
  if (chartExamIds.length > 0) {
    const { data: allPcts } = await supabase
      .from("submissions")
      .select("exam_id, percentage")
      .in("exam_id", chartExamIds)
      .gt("score", 0);
    const pctGroups = new Map<string, number[]>();
    for (const p of allPcts || []) {
      if (!p.exam_id) continue;
      const arr = pctGroups.get(p.exam_id) || [];
      arr.push(Number(p.percentage) || 0);
      pctGroups.set(p.exam_id, arr);
    }
    for (const [eid, arr] of pctGroups) {
      examAvgMap.set(eid, Math.round(arr.reduce((a, b) => a + b, 0) / arr.length));
    }
  }

  const chartData = chartBaseSubs.map((s: any) => ({
    label: toDateLabel(s.exams.exam_date),
    percentage: Math.round(s.percentage || 0),
    rank: s.rank ?? undefined,
    avgPercentage: examAvgMap.get(s.exam_id),
    href: `/my-result/${s.id}`,
  }));

  const homeworkChartData = [...homeworkSubmissions]
    .filter((s: any) => s.exams?.exam_date)
    .sort((a: any, b: any) => new Date(a.exams.exam_date).getTime() - new Date(b.exams.exam_date).getTime())
    .map((s: any) => {
      const rawTitle = s.exams?.title || "";
      const cleanTitle =
        rawTitle
          .replace(/\[.*?\]/g, "")
          .replace(/\d+\s*단계/g, "")
          .trim() || toDateLabel(s.exams.exam_date);
      return {
        label: cleanTitle,
        percentage: Math.round(s.percentage || 0),
        href: `/homework-result/${s.id}`,
      };
    });

  const publishedExamIds = submissions
    .filter((s: any) => s.exams?.is_published)
    .map((s: any) => s.exam_id)
    .filter(Boolean) as string[];

  const examIdToSubId = new Map(
    submissions.filter((s: any) => s.exams?.is_published).map((s: any) => [s.exam_id, s.id])
  );

  let highErrorQuestions: any[] = [];

  if (publishedExamIds.length > 0) {
    const [{ data: examQuestions }, { data: myAnswers }] = await Promise.all([
      supabase
        .from("questions")
        .select("id, question_number, question_text, correct_answer, explanation, exam_id, exams(title, exam_date)")
        .in("exam_id", publishedExamIds)
        .neq("question_type", "vocabulary"),
      supabase
        .from("submission_answers")
        .select("question_id, is_correct")
        .in("submission_id", [...examIdToSubId.values()]),
    ]);

    const myWrongSet = new Set(
      (myAnswers || []).filter((a: any) => !a.is_correct).map((a: any) => a.question_id)
    );

    if (examQuestions && examQuestions.length > 0) {
      const { data: allAnswers } = await supabase
        .from("submission_answers")
        .select("question_id, is_correct")
        .in(
          "question_id",
          examQuestions.map((q: any) => q.id)
        );

      if (allAnswers) {
        const statsMap = new Map<string, { total: number; wrong: number }>();
        for (const ans of allAnswers) {
          const s = statsMap.get(ans.question_id) || { total: 0, wrong: 0 };
          s.total++;
          if (!ans.is_correct) s.wrong++;
          statsMap.set(ans.question_id, s);
        }

        highErrorQuestions = examQuestions
          .map((q: any) => {
            const stat = statsMap.get(q.id) || { total: 0, wrong: 0 };
            const errorRate = stat.total > 0 ? Math.round((stat.wrong / stat.total) * 100) : 0;
            return {
              ...q,
              errorRate,
              totalAnswers: stat.total,
              submissionId: examIdToSubId.get(q.exam_id),
              iMissed: myWrongSet.has(q.id),
            };
          })
          .filter((q: any) => q.totalAnswers >= 2 && q.errorRate >= 30)
          .sort((a: any, b: any) => b.errorRate - a.errorRate)
          .slice(0, 10);
      }
    }
  }

  const combinedExamPcts = [
    ...chartData.map((d) => d.percentage),
    ...omrSubmissions.map((s) => Math.round(Number(s.percentage || 0))),
  ];
  const avgExamScore =
    combinedExamPcts.length > 0
      ? `${Math.round(combinedExamPcts.reduce((acc, v) => acc + v, 0) / combinedExamPcts.length)}%`
      : "—";
  const totalExamCount = submissions.length + omrSubmissions.length;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="mypage" />

      <main className="flex-1 jp-container py-12 sm:py-16 space-y-16">
        {/* Editorial Profile Header + 3-Column Swiss KPI Strip */}
        <section className="space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[#DDDDDD]">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 shrink-0 overflow-hidden border border-[#DDDDDD] bg-[#F7F7F8]">
                {(student as any).avatar_url ? (
                  <Image
                    src={(student as any).avatar_url}
                    alt="프로필"
                    width={64}
                    height={64}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <User className="w-6 h-6 text-[#888888]" strokeWidth={1.5} />
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] tracking-[0.08em] uppercase text-[#777777]">
                    STUDENT PORTAL
                  </span>
                  {student.class_name && (
                    <span className="px-2 py-0.5 bg-[#111113] text-white text-[11px] font-medium">
                      {student.class_name}
                    </span>
                  )}
                </div>
                <h1 className="text-[32px] sm:text-[42px] font-bold tracking-[-0.035em] text-[#111113] leading-tight mt-1">
                  {(student as any).nickname || student.name}
                  {(student as any).nickname && (
                    <span className="text-[16px] font-normal text-[#777777] ml-2">
                      ({student.name})
                    </span>
                  )}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ProfileEdit
                currentNickname={(student as any).nickname || null}
                currentAvatarUrl={(student as any).avatar_url || null}
              />
              <LogoutButton />
            </div>
          </div>

          {/* 3 Editorial Metric Columns */}
          <div className="grid grid-cols-3 border-b border-[#DDDDDD]">
            {[
              { label: "시험 평균", value: avgExamScore },
              { label: "응시 시험", value: `${totalExamCount}건` },
              { label: "과제 수행", value: `${homeworkSubmissions.length}건` },
            ].map((m, i) => (
              <div
                key={m.label}
                className={`py-6 ${i > 0 ? "pl-5 sm:pl-8 border-l border-[#DDDDDD]" : "pr-4"}`}
              >
                <p className="text-[12px] text-[#777777]">{m.label}</p>
                <p className="mt-3 text-[28px] sm:text-[44px] font-bold wk-display tracking-[-0.03em] text-[#111113] wk-nums leading-none">
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          {/* Quick Archive Hairline Links */}
          <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-[#DDDDDD]">
            <Link
              href={`/vocab-wrongs/${studentId}`}
              className="py-6 sm:pr-8 sm:border-r border-b sm:border-b-0 border-[#DDDDDD] flex items-center justify-between hover:bg-[#F7F7F8] transition-colors group"
            >
              <div>
                <p className="text-[11px] tracking-[0.08em] uppercase text-[#777777]">VOCABULARY</p>
                <div className="flex items-center gap-2.5 mt-1">
                  <p className="text-[20px] font-bold text-[#111113]">단어 오답 아카이브</p>
                  {totalVocabWrongCount > 0 && (
                    <span className="px-2 py-0.5 bg-[#111113] text-white text-[11px] font-bold wk-nums">
                      {totalVocabWrongCount}단어
                    </span>
                  )}
                </div>
              </div>
              <ArrowUpRight className="w-5 h-5 text-[#777777] group-hover:text-[#111113]" strokeWidth={1.5} />
            </Link>

            <Link
              href={`/wrong-notes/${studentId}`}
              className="py-6 sm:pl-8 flex items-center justify-between hover:bg-[#F7F7F8] transition-colors group"
            >
              <div>
                <p className="text-[11px] tracking-[0.08em] uppercase text-[#777777]">QUESTIONS</p>
                <div className="flex items-center gap-2.5 mt-1">
                  <p className="text-[20px] font-bold text-[#111113]">문제 오답 아카이브</p>
                  {omrWrongCount > 0 && (
                    <span className="px-2 py-0.5 bg-[#DC2626] text-white text-[11px] font-bold wk-nums">
                      OMR 오답 {omrWrongCount}문항
                    </span>
                  )}
                </div>
              </div>
              <ArrowUpRight className="w-5 h-5 text-[#777777] group-hover:text-[#111113]" strokeWidth={1.5} />
            </Link>
          </div>
        </section>

        {/* Trend Charts */}
        {chartData.length > 0 && (
          <section className="pt-4 border-b border-[#DDDDDD] pb-12">
            <ScoreTrendChart
              title="01 / EXAM SCORE TREND · 정규 시험 추이"
              data={chartData}
              trendSuffix="이전 대비"
            />
          </section>
        )}

        {homeworkChartData.length > 0 && (
          <section className="pt-4 border-b border-[#DDDDDD] pb-12">
            <ScoreTrendChart
              title="02 / HOMEWORK TREND · 과제 성취도 추이"
              data={homeworkChartData}
              trendSuffix="이전 대비"
            />
          </section>
        )}

        {/* High Error Questions */}
        {highErrorQuestions.length > 0 && (
          <section className="space-y-4">
            <div className="pb-4 border-b border-[#DDDDDD]">
              <p className="section-header">HIGH ERROR QUESTIONS / 취약 문항 분석</p>
            </div>
            <div>
              {highErrorQuestions.map((q: any) => (
                <div
                  key={q.id}
                  className="py-5 border-b border-[#EEEEEE] flex items-start justify-between gap-4"
                >
                  <div className="space-y-1 flex-1 min-w-0">
                    <p className="text-[12px] text-[#777777] wk-nums">
                      {(q.exams as any)?.title} · #{q.question_number}
                    </p>
                    <p className="text-[15px] font-medium text-[#111113] line-clamp-2">
                      {q.question_text}
                    </p>
                    <p className="text-[13px] font-semibold text-[#3A6B56]">정답: {q.correct_answer}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="px-2.5 py-1 wk-chip-rose text-[11px] font-semibold wk-nums">
                      오답률 {q.errorRate}%
                    </span>
                    {q.iMissed && (
                      <span className="px-2 py-0.5 bg-[#111113] text-white text-[10.5px] font-medium">
                        내가 틀림
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Exam History */}
        <section className="space-y-4">
          <div className="pb-4 border-b border-[#DDDDDD]">
            <p className="section-header">EXAM HISTORY / 시험 응시 기록</p>
          </div>
          {submissions.length === 0 && omrSubmissions.length === 0 ? (
            <div className="py-10 border-b border-[#EEEEEE] text-[14px] text-[#777777]">
              아직 응시한 시험이 없습니다.
            </div>
          ) : (
            <div>
              {omrSubmissions.map((sub) => (
                <Link
                  key={`omr-${sub.id}`}
                  href={`/wrong-notes/${studentId}?exam=${encodeURIComponent(`omr-${sub.id}`)}`}
                  className="py-5 border-b border-[#EEEEEE] flex items-center justify-between gap-4 hover:bg-[#F7F7F8] transition-colors px-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-[#111113] text-white text-[10.5px] font-bold">
                        {getOmrShortLabel(sub.exam_key, sub.exam_title, sub.scope_label)}
                      </span>
                      <p className="font-semibold text-[16px] text-[#111113] truncate">
                        {sub.exam_title}
                      </p>
                    </div>
                    <p className="text-[12px] text-[#777777] mt-1 wk-nums">
                      {new Date(sub.submitted_at).toLocaleDateString("ko-KR")} ·{" "}
                      {sub.correct_count}/{sub.total_questions}문항 ({sub.percentage}%)
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 wk-nums">
                    <span className="font-black text-[17px] text-[#111113]">
                      {sub.score}/{sub.max_score}점
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-[#777777]" strokeWidth={1.5} />
                  </div>
                </Link>
              ))}
              {submissions.map((sub: any) => {
                const exam = sub.exams;
                return (
                  <div
                    key={sub.id}
                    className="py-5 border-b border-[#EEEEEE] flex items-center justify-between gap-4 hover:bg-[#F7F7F8] transition-colors px-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[16px] text-[#111113] truncate">
                        {exam?.title || "시험"}
                      </p>
                      <p className="text-[12px] text-[#777777] mt-0.5 wk-nums">
                        {exam?.exam_date ? new Date(exam.exam_date).toLocaleDateString("ko-KR") : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      {exam?.is_published ? (
                        <>
                          <div className="text-right wk-nums">
                            <p className="wk-display font-bold text-[18px] text-[#111113]">
                              {sub.score}
                              <span className="text-[12px] text-[#888888] font-normal">
                                /{sub.total_points}
                              </span>
                            </p>
                            {sub.rank && (
                              <p className="text-[11px] text-[#8C6A3D] font-semibold">{sub.rank}위</p>
                            )}
                          </div>
                          <Link
                            href={`/my-result/${sub.id}`}
                            className="px-4 py-2 bg-[#111113] hover:bg-[#333333] text-white text-[12px] font-medium transition-colors"
                          >
                            결과 보기
                          </Link>
                        </>
                      ) : (
                        <span className="text-[11px] wk-chip-neutral px-2.5 py-1">결과 공개 전</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Homework History */}
        <section className="space-y-4">
          <div className="pb-4 border-b border-[#DDDDDD]">
            <p className="section-header">HOMEWORK HISTORY / 과제 제출 기록</p>
          </div>
          {homeworkSubmissions.length === 0 ? (
            <div className="py-10 border-b border-[#EEEEEE] text-[14px] text-[#777777]">
              아직 제출한 과제가 없습니다.
            </div>
          ) : (
            <div>
              {homeworkSubmissions.map((sub: any) => {
                const exam = sub.exams;
                return (
                  <div
                    key={sub.id}
                    className="py-5 border-b border-[#EEEEEE] flex items-center justify-between gap-4 hover:bg-[#F7F7F8] transition-colors px-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[16px] text-[#111113] truncate">
                        {exam?.title || "과제"}
                      </p>
                      <p className="text-[12px] text-[#777777] mt-0.5 wk-nums">
                        {exam?.exam_date ? new Date(exam.exam_date).toLocaleDateString("ko-KR") : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="wk-display font-bold text-[18px] text-[#111113] wk-nums">
                        {sub.score}
                        <span className="text-[12px] text-[#888888] font-normal">
                          /{sub.total_points}
                        </span>
                      </span>
                      <Link
                        href={`/homework-result/${sub.id}`}
                        className="px-4 py-2 border border-[#111113] text-[#111113] hover:bg-[#111113] hover:text-white text-[12px] font-medium transition-colors"
                      >
                        결과 보기
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
