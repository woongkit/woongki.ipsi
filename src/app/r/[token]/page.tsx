import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { ExternalLink, CheckCircle2, TrendingUp, Calendar, BookOpen } from "lucide-react";
import { getClassDef, normalizeClassName } from "@/lib/classes";
import {
  ATTENDANCE_META,
  buildAutoWeeklyFeedback,
  CLINIC_GRADE_META,
  HOMEWORK_META,
  type DailyRecord,
} from "@/lib/wk-ops";
import { CIRCLED_NUMS, type OmrSubmissionRow } from "@/lib/omr-sets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "WOONGKEY ENGLISH · 학부모 학습 리포트",
  description: "입시는이쌤 고등부 영어 김웅기T · 로그인 없이 확인하는 주간·누적 학습 리포트",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getAdminDb() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

const DEMO_STUDENT = {
  id: "demo",
  name: "박나운",
  class_name: "심학2",
};

const DEMO_RECORDS: DailyRecord[] = [
  {
    id: "demo-1",
    student_id: "demo",
    class_name: "심학2",
    record_date: "2026-12-09",
    week_label: "12월 2주차",
    attendance: "present",
    vocab_score: 84,
    homework_status: "partial",
    clinic_grade: "B",
    retest_required: true,
    retest_score: 96,
    retest_completed: true,
    retest_reason: "오답 5번씩 정리 후 구두 재시험 통과",
    weekend_summon: false,
    weekend_completed: true,
    memo: "동사·준동사 구분 개념 재정리 및 유사 문항 점검 완료",
  },
  {
    id: "demo-2",
    student_id: "demo",
    class_name: "심학2",
    record_date: "2026-12-14",
    week_label: "12월 3주차",
    attendance: "present",
    vocab_score: 92,
    homework_status: "done",
    clinic_grade: "B",
    retest_required: false,
    retest_score: null,
    retest_completed: false,
    retest_reason: "",
    weekend_summon: false,
    weekend_completed: false,
    memo: "주제문·선지 소거 근거 파악이 매우 안정적임",
  },
  {
    id: "demo-3",
    student_id: "demo",
    class_name: "심학2",
    record_date: "2026-12-16",
    week_label: "12월 3주차",
    attendance: "present",
    vocab_score: 96,
    homework_status: "done",
    clinic_grade: "A",
    retest_required: false,
    retest_score: null,
    retest_completed: false,
    retest_reason: "",
    weekend_summon: false,
    weekend_completed: false,
    memo: "전 문항 성실히 풀이 및 오답 근거 정리까지 완벽 수행",
  },
  {
    id: "demo-4",
    student_id: "demo",
    class_name: "심학2",
    record_date: "2026-12-21",
    week_label: "12월 4주차",
    attendance: "present",
    vocab_score: 100,
    homework_status: "done",
    clinic_grade: "A",
    retest_required: false,
    retest_score: null,
    retest_completed: false,
    retest_reason: "",
    weekend_summon: false,
    weekend_completed: false,
    memo: "핵심 어법(동사·준동사·관계사) 적용 정확도 우수 / 수업 집중도와 필기 태도 우수",
  },
];

const DEMO_OMR_SUBMISSIONS: OmrSubmissionRow[] = [
  {
    id: "demo-omr-1",
    exam_key: "mt-g2-mini-01",
    exam_title: "[심학2] 마더텅 고2 미니모고 1회차",
    scope_label: "전체",
    class_name: "심학2",
    student_name: "박나운",
    answers: { "1": 3, "2": 2, "3": 4, "4": 2, "5": 4, "6": 5, "7": 1, "8": 4, "9": 3, "10": 5, "11": 1, "12": 5 },
    question_results: [
      { num: 5, studentAnswer: 4, correctAnswer: 2, isCorrect: false, points: 3, type: "어법", source: "2026년 6월 29번" },
      { num: 7, studentAnswer: 1, correctAnswer: 3, isCorrect: false, points: 3, type: "빈칸 추론", source: "2026년 9월 34번" },
    ],
    total_questions: 12,
    answered_count: 12,
    correct_count: 10,
    wrong_count: 2,
    score: 22,
    max_score: 28,
    percentage: 83.3,
    wrong_numbers: [5, 7],
    submitted_at: "2026-12-21T10:35:00.000Z",
  },
];

export default async function ParentMobileReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const isDemo = token === "demo";

  let student: { id: string; name: string; class_name: string | null } | null = null;
  let records: DailyRecord[] = [];
  let omrSubs: OmrSubmissionRow[] = [];

  if (isDemo) {
    student = DEMO_STUDENT;
    records = DEMO_RECORDS;
    omrSubs = DEMO_OMR_SUBMISSIONS;
  } else {
    if (!UUID_REGEX.test(token)) {
      notFound();
    }
    const db = getAdminDb();
    const { data: stuData } = await db
      .from("students")
      .select("id, name, class_name")
      .eq("id", token)
      .single();

    if (!stuData) {
      notFound();
    }

    student = stuData;
    const normCls = normalizeClassName(stuData.class_name);

    const [{ data: recData }, { data: omrData }] = await Promise.all([
      db
        .from("daily_records")
        .select("*")
        .eq("student_id", stuData.id)
        .order("record_date", { ascending: true }),
      db
        .from("omr_submissions")
        .select("*")
        .eq("student_name", stuData.name)
        .eq("class_name", normCls)
        .order("submitted_at", { ascending: false })
        .limit(5),
    ]);

    records = (recData as DailyRecord[]) || [];
    omrSubs = (omrData as OmrSubmissionRow[]) || [];
  }

  const clsId = normalizeClassName(student.class_name);
  const classDef = getClassDef(clsId);
  const sortedAsc = [...records].sort((a, b) => a.record_date.localeCompare(b.record_date));
  const sortedDesc = [...sortedAsc].reverse();
  const latestRec = sortedDesc[0] || null;
  const latestWeekLabel = latestRec?.week_label || "최근 학습";

  const fb = buildAutoWeeklyFeedback({
    studentName: student.name,
    className: clsId,
    weekLabel: latestWeekLabel,
    records: sortedAsc,
  });

  const recentChartRecords = sortedAsc.slice(-6);
  const latestOmr = omrSubs[0] || null;

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111113] selection:bg-[#111113] selection:text-white">
      <div className="max-w-lg mx-auto min-h-screen bg-white border-x border-[#E9EBEF] flex flex-col">
        {/* Demo Notice Strip */}
        {isDemo && (
          <div className="bg-[#FBF5EC] border-b border-[#F3E2C7] px-5 py-2 text-[11.5px] font-bold text-[#92400E] flex items-center justify-between gap-2">
            <span>학부모 비로그인 화면 미리보기 (4회 누적 샘플)</span>
            <span className="text-[10.5px] opacity-80">NO-LOGIN</span>
          </div>
        )}

        {/* Top Obsidian Editorial Header */}
        <header className="bg-[#111113] text-white px-5 pt-6 pb-7">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center bg-white text-[#111113] text-[11px] font-black tracking-wider px-2 py-0.5">
                WK
              </span>
              <span className="text-[12px] font-bold tracking-[0.14em] text-white/90">
                WOONGKEY ENGLISH
              </span>
            </div>
            <span className="text-[11px] font-semibold text-white/65 tabular-nums">
              {latestRec ? `기준일 ${latestRec.record_date}` : "실시간 연동"}
            </span>
          </div>

          <p className="text-[11px] font-bold tracking-[0.08em] text-white/60 uppercase mb-1">
            PARENT WEEKLY &amp; CUMULATIVE REPORT
          </p>
          <h1 className="text-[24px] font-black tracking-tight leading-snug">
            {student.name} 학생 학습 리포트
          </h1>
          <p className="text-[12.5px] text-white/75 mt-1.5">
            입시는이쌤 고등부 영어 · {classDef.label} ({clsId}) · 담당 김웅기T
          </p>

          {fb.trendTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-4">
              {fb.trendTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/12 text-white text-[11px] font-bold border border-white/15"
                >
                  <CheckCircle2 className="w-3 h-3 text-[#86EFAC]" />
                  {tag}
                </span>
              ))}
            </div>
          )}
        </header>

        {/* 4-Cell Swiss Hairline KPI Strip */}
        <section className="grid grid-cols-2 border-b border-[#111113] tabular-nums">
          <div className="p-4 border-r border-b border-[#E9EBEF]">
            <p className="text-[11px] font-bold text-[#71717A]">
              {fb.stats.monthNum}월 누적 출석
            </p>
            <p className="text-[22px] font-black text-[#111113] mt-1">
              {fb.stats.monthlyAttended}회
            </p>
            <p className="text-[11px] text-[#52525B] mt-0.5">
              {fb.stats.attendanceStreak >= 2
                ? `최근 ${fb.stats.attendanceStreak}회 연속 정상출석`
                : latestRec
                ? `최근 ${ATTENDANCE_META[latestRec.attendance].label}`
                : "기록 대기"}
            </p>
          </div>

          <div className="p-4 border-b border-[#E9EBEF]">
            <p className="text-[11px] font-bold text-[#71717A]">최근 1차 단어 테스트</p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <p className="text-[22px] font-black text-[#111113]">
                {latestRec ? `${latestRec.vocab_score}점` : "-"}
              </p>
              {fb.stats.vocabDelta !== null && fb.stats.vocabDelta !== 0 && (
                <span
                  className={`text-[11.5px] font-black ${
                    fb.stats.vocabDelta > 0 ? "text-[#166534]" : "text-[#DC2626]"
                  }`}
                >
                  {fb.stats.vocabDelta > 0 ? `+${fb.stats.vocabDelta}` : fb.stats.vocabDelta}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#52525B] mt-0.5">
              {fb.stats.avgVocab !== null
                ? `누적 평균 ${fb.stats.avgVocab}점 (기준 90점)`
                : "90점 이상 1차 통과"}
            </p>
          </div>

          <div className="p-4 border-r border-[#E9EBEF]">
            <p className="text-[11px] font-bold text-[#71717A]">과제 · 클리닉 등급</p>
            <p className="text-[20px] font-black text-[#111113] mt-1">
              {latestRec
                ? `${HOMEWORK_META[latestRec.homework_status].label} · ${latestRec.clinic_grade}등급`
                : "-"}
            </p>
            <p className="text-[11px] text-[#52525B] mt-0.5">
              {latestRec
                ? `클리닉 ${CLINIC_GRADE_META[latestRec.clinic_grade].desc}${
                    fb.stats.clinicAStreak >= 2 ? ` (${fb.stats.clinicAStreak}연속)` : ""
                  }`
                : "기록 대기"}
            </p>
          </div>

          <div className="p-4">
            <p className="text-[11px] font-bold text-[#71717A]">최근 실전 OMR</p>
            <p className="text-[20px] font-black text-[#111113] mt-1">
              {latestOmr ? `${latestOmr.percentage}%` : "-"}
            </p>
            <p className="text-[11px] text-[#52525B] mt-0.5 truncate">
              {latestOmr
                ? `${latestOmr.correct_count}/${latestOmr.total_questions}문항 (${latestOmr.score}/${latestOmr.max_score}점)`
                : "응시 기록 대기"}
            </p>
          </div>
        </section>

        <main className="flex-1 divide-y divide-[#E9EBEF]">
          {/* SECTION 01: CUMULATIVE TEACHER FEEDBACK */}
          <section className="px-5 py-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
              <h2 className="text-[15px] font-black tracking-tight">
                01. 담당 강사 주간·누적 피드백
              </h2>
              <span className="text-[11px] font-bold text-[#71717A]">
                {latestWeekLabel}
              </span>
            </div>

            {!latestRec ? (
              <div className="bg-[#FAFAFB] border border-[#E9EBEF] p-4 text-[13px] text-[#52525B]">
                이번 주 첫 출결·단어·클리닉 기록이 등록되면 담당 강사 맞춤 피드백이 자동으로 업데이트됩니다.
              </div>
            ) : (
              <div className="space-y-3.5 text-[13.5px] leading-relaxed">
                <div className="bg-[#FAFAFB] border-l-2 border-[#111113] px-4 py-3">
                  <p className="text-[11.5px] font-black text-[#111113] mb-1">
                    출결 &amp; 과제 태도
                  </p>
                  <p className="text-[#27272A]">{fb.attitude}</p>
                </div>

                <div className="bg-[#FAFAFB] border-l-2 border-[#111113] px-4 py-3">
                  <p className="text-[11.5px] font-black text-[#111113] mb-1">
                    단어 · 클리닉 정밀 진단
                  </p>
                  <p className="text-[#27272A]">{fb.diagnosis}</p>
                </div>

                <div className="bg-[#EDF5F1]/65 border-l-2 border-[#166534] px-4 py-3">
                  <p className="text-[11.5px] font-black text-[#166534] mb-1">
                    다음 주 처방 &amp; 가정 협조
                  </p>
                  <p className="text-[#1F2937]">{fb.prescription}</p>
                </div>
              </div>
            )}
          </section>

          {/* SECTION 02: VOCAB CUMULATIVE TREND */}
          {recentChartRecords.length > 0 && (
            <section className="px-5 py-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
                <h2 className="text-[15px] font-black tracking-tight flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4" />
                  02. 단어 테스트 누적 추이
                </h2>
                <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                  최근 {recentChartRecords.length}회 · 통과 기준 90점
                </span>
              </div>

              <div className="relative pt-4 pb-2">
                {/* 90-point reference line */}
                <div
                  className="absolute left-0 right-0 border-t border-dashed border-[#A1A1AA] pointer-events-none flex justify-end"
                  style={{ bottom: "calc(38px + 0.9 * 110px)" }}
                >
                  <span className="text-[10px] font-bold text-[#71717A] bg-white px-1 -mt-2">
                    90점 기준
                  </span>
                </div>

                <div className="grid gap-3 items-end" style={{ gridTemplateColumns: `repeat(${recentChartRecords.length}, minmax(0, 1fr))` }}>
                  {recentChartRecords.map((rec) => {
                    const score = rec.attendance === "absent" ? 0 : rec.vocab_score;
                    const barHeight = Math.max(8, Math.round((score / 100) * 110));
                    const passed = score >= 90;
                    return (
                      <div key={rec.id} className="flex flex-col items-center gap-1.5 tabular-nums">
                        <span
                          className={`text-[12px] font-black ${
                            rec.attendance === "absent"
                              ? "text-[#A1A1AA]"
                              : passed
                              ? "text-[#111113]"
                              : "text-[#B45309]"
                          }`}
                        >
                          {rec.attendance === "absent" ? "결석" : `${score}`}
                        </span>
                        <div className="w-full h-[110px] flex items-end justify-center">
                          <div
                            className={`w-8 sm:w-10 transition-all ${
                              rec.attendance === "absent"
                                ? "bg-[#E4E4E7]"
                                : passed
                                ? "bg-[#111113]"
                                : "bg-[#D97706]"
                            }`}
                            style={{ height: `${barHeight}px` }}
                          />
                        </div>
                        <div className="text-center leading-tight">
                          <p className="text-[11px] font-bold text-[#3F3F46]">
                            {rec.record_date.slice(5).replace("-", "/")}
                          </p>
                          <p className="text-[10px] font-semibold text-[#71717A]">
                            클리닉 {rec.clinic_grade}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* SECTION 03: RECENT OMR EXAMS & WRONG QUESTIONS */}
          {omrSubs.length > 0 && (
            <section className="px-5 py-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
                <h2 className="text-[15px] font-black tracking-tight flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  03. 실전 모의고사 · OMR 결과
                </h2>
                <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                  최근 {omrSubs.length}건
                </span>
              </div>

              <div className="space-y-3">
                {omrSubs.map((sub) => {
                  const wrongDetails = (sub.question_results || []).filter((r) => !r.isCorrect);
                  return (
                    <div
                      key={sub.id}
                      className="border border-[#E9EBEF] p-4 space-y-2.5 bg-[#FAFAFB]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[13.5px] font-black text-[#111113]">
                            {sub.exam_title}
                          </p>
                          <p className="text-[11px] text-[#71717A] mt-0.5 tabular-nums">
                            범위 {sub.scope_label} ·{" "}
                            {new Date(sub.submitted_at).toLocaleDateString("ko-KR", {
                              month: "long",
                              day: "numeric",
                            })}
                          </p>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <span className="inline-block px-2.5 py-1 bg-[#111113] text-white text-[12px] font-black">
                            {sub.correct_count}/{sub.total_questions} ({sub.percentage}%)
                          </span>
                          <p className="text-[10.5px] text-[#71717A] mt-0.5">
                            {sub.score} / {sub.max_score}점
                          </p>
                        </div>
                      </div>

                      {wrongDetails.length === 0 ? (
                        <p className="text-[12px] font-bold text-[#166534]">
                          전 문항 정답 — 완벽하게 소화했습니다!
                        </p>
                      ) : (
                        <div className="space-y-1.5 pt-1 border-t border-[#E4E4E7]">
                          <p className="text-[11px] font-bold text-[#52525B]">
                            집중 복습 오답 문항 ({wrongDetails.length}문항)
                          </p>
                          <div className="flex flex-wrap gap-1.5 tabular-nums">
                            {wrongDetails.map((w) => (
                              <span
                                key={w.num}
                                className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-[#FECACA] text-[#B91C1C] text-[11.5px] font-bold"
                              >
                                <span>{String(w.num).padStart(2, "0")}번</span>
                                <span className="text-[10.5px] text-[#71717A] font-medium">
                                  {w.type}
                                </span>
                                <span className="text-[10.5px]">
                                  ({w.studentAnswer ? CIRCLED_NUMS[w.studentAnswer] : "무"}→{CIRCLED_NUMS[w.correctAnswer]})
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SECTION 04: RECENT SESSION LEDGER */}
          {sortedDesc.length > 0 && (
            <section className="px-5 py-6 space-y-3">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
                <h2 className="text-[15px] font-black tracking-tight flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  04. 회차별 누적 학습 기록
                </h2>
                <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                  총 {sortedDesc.length}회
                </span>
              </div>

              <div className="divide-y divide-[#E9EBEF]">
                {sortedDesc.slice(0, 8).map((rec) => (
                  <div key={rec.id} className="py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-black text-[#111113]">
                          {rec.record_date.slice(5).replace("-", "/")}
                        </span>
                        <span className="text-[11px] font-semibold text-[#71717A]">
                          {rec.week_label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span className="px-1.5 py-0.5 bg-[#F4F4F5] text-[#111113]">
                          {ATTENDANCE_META[rec.attendance].label}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 ${
                            rec.vocab_score >= 90
                              ? "bg-[#EDF5F1] text-[#166534]"
                              : "bg-[#FBF5EC] text-[#92400E]"
                          }`}
                        >
                          단어 {rec.vocab_score}점
                          {rec.retest_completed && rec.retest_score
                            ? ` → 재시 ${rec.retest_score}`
                            : ""}
                        </span>
                        <span className="px-1.5 py-0.5 bg-[#F4F4F5] text-[#3F3F46]">
                          과제 {HOMEWORK_META[rec.homework_status].label}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 ${
                            rec.clinic_grade === "A"
                              ? "bg-[#111113] text-white"
                              : rec.clinic_grade === "B"
                              ? "bg-[#F4F4F5] text-[#111113]"
                              : "bg-[#FCF2F1] text-[#DC2626]"
                          }`}
                        >
                          클리닉 {rec.clinic_grade}
                        </span>
                      </div>
                    </div>
                    {rec.memo?.trim() && (
                      <p className="text-[12px] text-[#52525B] leading-relaxed">
                        · {rec.memo.trim()}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* SECTION 05: SCHEDULE & TEACHER OT */}
          <section className="px-5 py-6 bg-[#FAFAFB] space-y-3">
            <p className="text-[11px] font-black tracking-[0.08em] text-[#71717A] uppercase">
              CLASS SCHEDULE &amp; TEACHER GUIDE
            </p>
            <div className="space-y-1 text-[12.5px] text-[#3F3F46]">
              <p>
                <strong className="text-[#111113]">정규 수업:</strong> {classDef.schedule}
              </p>
              <p>
                <strong className="text-[#111113]">정규 클리닉:</strong> {classDef.clinic}
              </p>
            </div>
            <a
              href={classDef.otYoutubeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#111113] border border-[#111113] bg-white px-3.5 py-2 hover:bg-[#111113] hover:text-white transition-colors"
            >
              <span>{classDef.label} 커리큘럼 OT 영상 보기</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </section>
        </main>

        {/* Footer */}
        <footer className="bg-[#111113] text-white/70 px-5 py-5 text-[11.5px] space-y-1">
          <p className="font-bold text-white">
            입시는이쌤 고등부 영어 · WOONGKEY ENGLISH 김웅기T
          </p>
          <p>
            궁금하신 점이나 상담 요청은 언제든 선생님 번호로 편하게 회신해 주세요.
          </p>
        </footer>
      </div>
    </div>
  );
}
