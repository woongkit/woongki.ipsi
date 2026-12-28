import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { ExternalLink, CheckCircle2, TrendingUp, Calendar, BookOpen } from "lucide-react";
import { getClassDef, normalizeClassName } from "@/lib/classes";
import {
  ATTENDANCE_META,
  buildAutoWeeklyFeedback,
  CLINIC_FEEDBACK_START_DATE,
  CLINIC_GRADE_META,
  detectClinicFollowup,
  formatClinicFollowupLabel,
  formatClinicGradeLabel,
  formatClinicGradeShort,
  formatKoreanShortDate,
  HOMEWORK_META,
  isVocabNotTaken,
  resolveRecordVocabRange,
  type DailyRecord,
} from "@/lib/wk-ops";
import {
  buildStudentOmrAnalytics,
  CIRCLED_NUMS,
  type OmrSubmissionRow,
} from "@/lib/omr-sets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "입시는이쌤 · 김웅기 영어 학부모 학습 리포트",
  description: "입시는이쌤 고등부 김웅기 영어 · 로그인 없이 확인하는 일자별·누적 학습 리포트",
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
  name: "최유빈",
  class_name: "심학2",
};

const DEMO_RECORDS: DailyRecord[] = [
  {
    id: "demo-1",
    student_id: "demo",
    class_name: "심학2",
    record_date: "2026-12-21",
    week_label: "12월 4주차",
    attendance: "present",
    vocab_score: 96,
    homework_status: "none",
    clinic_grade: "A",
    retest_required: false,
    retest_score: null,
    retest_completed: false,
    retest_reason: "",
    weekend_summon: false,
    weekend_completed: false,
    memo: "핵심 어법(동사·준동사·관계사) 적용 정확도 우수",
  },
];

const DEMO_OMR_SUBMISSIONS: OmrSubmissionRow[] = [
  {
    id: "demo-omr-1",
    exam_key: "mt-g2-mini-01",
    exam_title: "[심학2] 마더텅 고2 미니모고 1회차",
    scope_label: "전체",
    class_name: "심학2",
    student_name: "최유빈",
    answers: { "1": 3, "2": 2, "3": 1, "4": 1, "5": 2, "6": 5, "7": 1, "8": 1, "9": 2, "10": 1, "11": 2, "12": 1 },
    question_results: [
      { num: 3, studentAnswer: 1, correctAnswer: 4, isCorrect: false, points: 2, type: "글의 요지" },
      { num: 4, studentAnswer: 1, correctAnswer: 2, isCorrect: false, points: 2, type: "글의 주제" },
      { num: 7, studentAnswer: 1, correctAnswer: 3, isCorrect: false, points: 3, type: "빈칸 추론" },
      { num: 8, studentAnswer: 1, correctAnswer: 4, isCorrect: false, points: 3, type: "빈칸 추론" },
      { num: 9, studentAnswer: 2, correctAnswer: 3, isCorrect: false, points: 2, type: "흐름과 무관한 문장" },
      { num: 10, studentAnswer: 1, correctAnswer: 5, isCorrect: false, points: 2, type: "문장 삽입" },
      { num: 11, studentAnswer: 2, correctAnswer: 1, isCorrect: false, points: 2, type: "장문 제목" },
      { num: 12, studentAnswer: 1, correctAnswer: 5, isCorrect: false, points: 2, type: "장문 어휘" },
    ],
    total_questions: 12,
    answered_count: 12,
    correct_count: 4,
    wrong_count: 8,
    score: 10,
    max_score: 28,
    percentage: 33.3,
    wrong_numbers: [3, 4, 7, 8, 9, 10, 11, 12],
    submitted_at: "2026-12-21T10:42:38.000Z",
  },
  {
    id: "demo-omr-peer-1",
    exam_key: "mt-g2-mini-01",
    exam_title: "[심학2] 마더텅 고2 미니모고 1회차",
    scope_label: "전체",
    class_name: "심학2",
    student_name: "허유주",
    answers: {},
    question_results: [],
    total_questions: 12,
    answered_count: 12,
    correct_count: 7,
    wrong_count: 5,
    score: 15,
    max_score: 28,
    percentage: 58.3,
    wrong_numbers: [5, 6, 8, 9, 11],
    submitted_at: "2026-12-21T10:42:47.000Z",
  },
  {
    id: "demo-omr-peer-2",
    exam_key: "mt-g2-mini-01",
    exam_title: "[심학2] 마더텅 고2 미니모고 1회차",
    scope_label: "전체",
    class_name: "심학2",
    student_name: "김지후",
    answers: {},
    question_results: [],
    total_questions: 12,
    answered_count: 12,
    correct_count: 4,
    wrong_count: 8,
    score: 8,
    max_score: 28,
    percentage: 33.3,
    wrong_numbers: [3, 5, 6, 7, 8, 10, 11, 12],
    submitted_at: "2026-12-21T10:42:54.000Z",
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
  let allRecords: DailyRecord[] = [];
  let allOmrSubmissions: OmrSubmissionRow[] = [];

  if (isDemo) {
    student = DEMO_STUDENT;
    allRecords = DEMO_RECORDS;
    allOmrSubmissions = DEMO_OMR_SUBMISSIONS;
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

    const [{ data: recData }, { data: omrData }] = await Promise.all([
      db
        .from("daily_records")
        .select("*")
        .eq("student_id", stuData.id)
        .order("record_date", { ascending: true }),
      db
        .from("omr_submissions")
        .select("*")
        .order("submitted_at", { ascending: false })
        .limit(300),
    ]);

    allRecords = (recData as DailyRecord[]) || [];
    allOmrSubmissions = (omrData as OmrSubmissionRow[]) || [];
  }

  const clsId = normalizeClassName(student.class_name);
  const classDef = getClassDef(clsId);

  // 정규 클리닉 기록은 2026-12-21(2주차 본교재 시작 회차)부터 표시·누적
  const clinicRecordsAsc = allRecords
    .filter((r) => r.record_date >= CLINIC_FEEDBACK_START_DATE)
    .sort((a, b) => a.record_date.localeCompare(b.record_date));
  const clinicRecordsDesc = [...clinicRecordsAsc].reverse();
  const latestRec = clinicRecordsDesc[0] || null;
  const latestVocabRange = resolveRecordVocabRange(latestRec);
  const latestWeekLabel = latestRec?.week_label || "최근 학습";
  const latestVocabSkipped = isVocabNotTaken(latestRec);
  const latestIsSecondRetest = Boolean(
    latestRec &&
      !latestVocabSkipped &&
      !latestRec.retest_completed &&
      latestRec.retest_score !== null &&
      latestRec.retest_score !== undefined &&
      latestRec.retest_score < 90
  );
  const latestRetestDateStr =
    latestRec && !latestVocabSkipped && !latestRec.retest_completed
      ? latestIsSecondRetest
        ? formatKoreanShortDate(latestRec.retest2_date)
        : latestRec.vocab_score < 90 || (latestRec.attendance === "absent" && latestRec.retest_required)
          ? formatKoreanShortDate(latestRec.retest_date)
          : ""
      : "";
  const latestFollowupPlan =
    latestRec && (latestRec.clinic_grade === "incomplete" || latestRec.clinic_grade === "C")
      ? detectClinicFollowup(latestRec.memo, latestRec.makeup_date)
      : "";
  const latestFollowupLabel = latestRec
    ? formatClinicFollowupLabel(latestFollowupPlan, latestRec.makeup_date)
    : "";

  const omrAnalytics = buildStudentOmrAnalytics({
    studentName: student.name,
    className: clsId,
    allSubmissions: allOmrSubmissions,
    targetDate: latestRec?.record_date || null,
  });

  const activeOmr = latestRec ? omrAnalytics.forTargetDate : omrAnalytics.latest;
  const activeOmrRaw = latestRec ? omrAnalytics.forTargetDateRaw : omrAnalytics.latestRaw;

  const fb = buildAutoWeeklyFeedback({
    studentName: student.name,
    className: clsId,
    weekLabel: latestWeekLabel,
    records: allRecords,
    targetDate: latestRec?.record_date,
    baselineDate: CLINIC_FEEDBACK_START_DATE,
    omrSummary: activeOmr,
  });

  const recentVocabChart = clinicRecordsAsc.slice(-6);
  const latestOmr = activeOmr;
  const omrDiff =
    latestOmr && latestOmr.classAvgScore !== null
      ? Number((latestOmr.score - latestOmr.classAvgScore).toFixed(1))
      : null;
  const omrSeriesName = !latestOmr
    ? "실전 OMR"
    : latestOmr.shortTitle.startsWith("미니모고")
    ? "미니모고"
    : latestOmr.shortTitle.startsWith("ANTIFREEZE")
    ? "ANTIFREEZE"
    : "실전 OMR";
  const vocabSectionNo = latestOmr ? "03" : "02";
  const ledgerSectionNo = latestOmr ? "04" : "03";

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111113] selection:bg-[#111113] selection:text-white">
      <div className="max-w-lg mx-auto min-h-screen bg-white border-x border-[#E9EBEF] flex flex-col">
        {/* Demo Notice Strip */}
        {isDemo && (
          <div className="bg-[#FBF5EC] border-b border-[#F3E2C7] px-5 py-2 text-[11.5px] font-bold text-[#92400E] flex items-center justify-between gap-2">
            <span>학부모 비로그인 화면 미리보기 (12/21 첫 회차 샘플)</span>
            <span className="text-[10.5px] opacity-80">NO-LOGIN</span>
          </div>
        )}

        {/* Top Obsidian Editorial Header */}
        <header className="bg-[#111113] text-white px-5 pt-6 pb-7">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center bg-white text-[#111113] text-[11px] font-black tracking-wider px-2 py-0.5">
                입시는이쌤
              </span>
              <span className="text-[13px] font-extrabold tracking-tight text-white/95">
                김웅기 영어
              </span>
            </div>
            <span className="text-[11px] font-semibold text-white/65 tabular-nums">
              {latestRec ? formatKoreanShortDate(latestRec.record_date) : "실시간 연동"}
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
                ? `금일 ${ATTENDANCE_META[latestRec.attendance].label}`
                : "기록 대기"}
            </p>
          </div>

          <div className="p-4 border-b border-[#E9EBEF]">
            <p className="text-[11px] font-bold text-[#71717A]">
              1차 단어 테스트{latestVocabRange ? ` · ${latestVocabRange}` : ""}
            </p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <p className="text-[22px] font-black text-[#111113]">
                {!latestRec
                  ? "-"
                  : latestVocabSkipped
                  ? "미응시"
                  : `${latestRec.vocab_score}점`}
              </p>
              {!latestVocabSkipped && fb.stats.vocabDelta !== null && fb.stats.vocabDelta !== 0 && (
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
              {latestVocabSkipped
                ? "다음 수업 누적 범위 응시"
                : latestIsSecondRetest
                ? latestRetestDateStr
                  ? `재시 ${latestRec?.retest_score}점 → ${latestRetestDateStr} 재재시`
                  : `재시 ${latestRec?.retest_score}점 미통과 (재재시 예정)`
                : latestRetestDateStr
                ? `재시험 예정 ${latestRetestDateStr}`
                : fb.stats.avgVocab !== null
                ? `평균 ${fb.stats.avgVocab}점 (통과 90점)`
                : "90점 이상 1차 통과"}
            </p>
          </div>

          <div className={`p-4 ${latestOmr ? "border-r border-[#E9EBEF]" : "col-span-2"}`}>
            <p className="text-[11px] font-bold text-[#71717A]">이전 수업 과제 · 클리닉</p>
            <p className="text-[19px] font-black text-[#111113] mt-1">
              {latestRec
                ? `${HOMEWORK_META[latestRec.homework_status].label} · ${formatClinicGradeLabel(latestRec.clinic_grade)}`
                : "-"}
            </p>
            <p className="text-[11px] text-[#52525B] mt-0.5">
              {latestFollowupLabel
                ? latestFollowupLabel
                : latestRec
                ? `클리닉 ${CLINIC_GRADE_META[latestRec.clinic_grade].desc}${
                    fb.stats.clinicAStreak >= 2 ? ` (${fb.stats.clinicAStreak}연속)` : ""
                  }`
                : "기록 대기"}
            </p>
          </div>

          {latestOmr && (
            <div className="p-4">
              <p className="text-[11px] font-bold text-[#71717A] truncate">
                {latestOmr.shortTitle}
              </p>
              <div className="flex items-baseline gap-1 mt-1">
                <p className="text-[22px] font-black text-[#111113]">
                  {latestOmr.score}
                </p>
                <span className="text-[12.5px] font-bold text-[#71717A]">
                  / {latestOmr.maxScore}점
                </span>
              </div>
              <p className="text-[11px] text-[#52525B] mt-0.5 truncate">
                {`${
                  latestOmr.classRank !== null && latestOmr.classCount > 0
                    ? `반 ${latestOmr.classRank}등/${latestOmr.classCount}명`
                    : `${latestOmr.correctCount}/${latestOmr.totalQuestions}문항`
                }${latestOmr.classAvgScore !== null ? ` · 평균 ${latestOmr.classAvgScore}점` : ""}`}
              </p>
            </div>
          )}
        </section>

        <main className="flex-1 divide-y divide-[#E9EBEF]">
          {/* SECTION 01: TEACHER CLINIC FEEDBACK */}
          <section className="px-5 py-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
              <h2 className="text-[15px] font-black tracking-tight">
                01. 담당 강사 클리닉 피드백
              </h2>
              <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                {latestRec ? formatKoreanShortDate(latestRec.record_date) : latestWeekLabel}
              </span>
            </div>

            {!latestRec ? (
              <div className="bg-[#FAFAFB] border border-[#E9EBEF] p-4 text-[13px] text-[#52525B]">
                이번 회차 출결·단어·클리닉 기록이 등록되면 담당 강사 맞춤 피드백이 자동으로 업데이트됩니다.
              </div>
            ) : (
              <div className="space-y-3.5 text-[13.5px] leading-[1.75]">
                <div className="bg-[#FAFAFB] border-l-2 border-[#111113] px-4 py-3.5">
                  <p className="text-[11.5px] font-black text-[#111113] mb-1.5">
                    출결 &amp; 과제 태도
                  </p>
                  <p className="text-[#27272A] whitespace-pre-wrap">{fb.attitude}</p>
                </div>

                <div className="bg-[#FAFAFB] border-l-2 border-[#111113] px-4 py-3.5">
                  <p className="text-[11.5px] font-black text-[#111113] mb-1.5">
                    {latestOmr ? `단어 · ${latestOmr.shortTitle} · 클리닉 진단` : "단어 · 클리닉 진단"}
                  </p>
                  <p className="text-[#27272A] whitespace-pre-wrap">{fb.diagnosis}</p>
                </div>

                <div className="bg-[#EDF5F1]/65 border-l-2 border-[#166534] px-4 py-3.5">
                  <p className="text-[11.5px] font-black text-[#166534] mb-1.5">
                    다음 회차 처방 &amp; 가정 협조
                  </p>
                  <p className="text-[#1F2937] whitespace-pre-wrap">{fb.prescription}</p>
                </div>

                {(latestRetestDateStr || latestIsSecondRetest || latestFollowupLabel) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {latestIsSecondRetest ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12px] font-bold">
                        <Calendar className="w-3.5 h-3.5" />
                        단어 재재시 예정{latestRetestDateStr ? `: ${latestRetestDateStr}` : ""} (1차 재시 {latestRec?.retest_score}점)
                      </span>
                    ) : latestRetestDateStr ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFF7ED] border border-[#FED7AA] text-[#9A3412] text-[12px] font-bold">
                        <Calendar className="w-3.5 h-3.5" />
                        단어 재시험 예정: {latestRetestDateStr}
                      </span>
                    ) : null}
                    {latestFollowupLabel && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FBF5EC] border border-[#F3E2C7] text-[#92400E] text-[12px] font-bold">
                        <Calendar className="w-3.5 h-3.5" />
                        클리닉 보완: {latestFollowupLabel}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* SECTION 02: MINI MOCK / OMR SCORE vs CLASS AVG + WRONG TYPES + SCORE TREND */}
          {omrAnalytics.trend.length > 0 && latestOmr && (
            <section className="px-5 py-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
                <h2 className="text-[15px] font-black tracking-tight flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  02. {latestOmr.shortTitle} 성적 · 등수 · 평균 · 오답 유형
                </h2>
                <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                  총 {omrAnalytics.trend.length}회 응시
                </span>
              </div>

              {/* Score vs Rank vs Class Average Comparison Box */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-[1px] bg-[#111113] border border-[#111113] text-center tabular-nums">
                <div className="py-3 px-2 bg-[#111113] text-white">
                  <p className="text-[10.5px] font-bold text-white/70">학생 점수</p>
                  <p className="text-[19px] font-black mt-0.5">
                    {latestOmr.score}
                    <span className="text-[11.5px] font-bold text-white/70">/{latestOmr.maxScore}</span>
                  </p>
                  <p className="text-[10px] text-white/75 mt-0.5">
                    {latestOmr.correctCount}/{latestOmr.totalQuestions}문항 ({latestOmr.percentage}%)
                  </p>
                </div>
                <div className="py-3 px-2 bg-white">
                  <p className="text-[10.5px] font-bold text-[#71717A]">
                    {clsId} 반 등수
                  </p>
                  <p className="text-[19px] font-black text-[#111113] mt-0.5">
                    {latestOmr.classRank !== null ? `${latestOmr.classRank}등` : "-"}
                    {latestOmr.classCount > 0 && (
                      <span className="text-[11.5px] font-bold text-[#71717A]">
                        /{latestOmr.classCount}명
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-[#71717A] mt-0.5">
                    동점 시 공동 순위
                  </p>
                </div>
                <div className="py-3 px-2 bg-white">
                  <p className="text-[10.5px] font-bold text-[#71717A]">
                    {clsId} 반 평균
                  </p>
                  <p className="text-[19px] font-black text-[#111113] mt-0.5">
                    {latestOmr.classAvgScore !== null ? latestOmr.classAvgScore : "-"}
                    <span className="text-[11.5px] font-bold text-[#71717A]">
                      /{latestOmr.maxScore}
                    </span>
                  </p>
                  <p className="text-[10px] text-[#71717A] mt-0.5">
                    {latestOmr.classAvgPct !== null ? `정답률 ${latestOmr.classAvgPct}%` : ""}
                  </p>
                </div>
                <div className="py-3 px-2 bg-[#FAFAFB]">
                  <p className="text-[10.5px] font-bold text-[#71717A]">평균 대비</p>
                  <p
                    className={`text-[19px] font-black mt-0.5 ${
                      omrDiff === null
                        ? "text-[#111113]"
                        : omrDiff >= 0
                        ? "text-[#166534]"
                        : "text-[#DC2626]"
                    }`}
                  >
                    {omrDiff === null
                      ? "-"
                      : omrDiff > 0
                      ? `+${omrDiff}점`
                      : `${omrDiff}점`}
                  </p>
                  <p className="text-[10px] text-[#71717A] mt-0.5">
                    {omrDiff === null ? latestOmr.shortTitle : omrDiff >= 0 ? "반 평균 이상" : "보완 필요"}
                  </p>
                </div>
              </div>

              {/* Wrong Question Types Summary */}
              <div className="border border-[#E9EBEF] bg-[#FAFAFB] p-4 space-y-2.5">
                <p className="text-[12px] font-black text-[#111113]">
                  틀린 유형 분석 ({latestOmr.wrongNumbers.length}문항 오답)
                </p>
                {latestOmr.wrongTypeCounts.length === 0 ? (
                  <p className="text-[12.5px] font-bold text-[#166534]">
                    전 문항 정답 — 모든 유형을 정확히 해결했습니다!
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {latestOmr.wrongTypeCounts.map((wt) => (
                      <span
                        key={wt.type}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FCF2F1] border border-[#FECACA] text-[#B91C1C] text-[12px] font-bold"
                      >
                        <span>{wt.type}</span>
                        <span className="px-1 bg-[#DC2626] text-white text-[10px] font-black tabular-nums">
                          {wt.count}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                {activeOmrRaw &&
                  (activeOmrRaw.question_results || []).filter((r) => !r.isCorrect)
                    .length > 0 && (
                    <div className="pt-2 border-t border-[#E4E4E7] flex flex-wrap gap-1.5 tabular-nums">
                      {(activeOmrRaw.question_results || [])
                        .filter((r) => !r.isCorrect)
                        .map((w) => (
                          <span
                            key={w.num}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#E4E4E7] text-[#3F3F46] text-[11px] font-semibold"
                          >
                            <strong className="text-[#111113]">
                              {String(w.num).padStart(2, "0")}번
                            </strong>
                            <span className="text-[#71717A]">{w.type}</span>
                            <span className="text-[#DC2626] font-bold">
                              ({w.studentAnswer ? CIRCLED_NUMS[w.studentAnswer] : "무"}→
                              {CIRCLED_NUMS[w.correctAnswer]})
                            </span>
                          </span>
                        ))}
                    </div>
                  )}
              </div>

              {/* Multi-Round OMR Score Trend Chart (auto-grows as Round 2, 3, 4... are added) */}
              <div className="border border-[#E9EBEF] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-black text-[#111113] flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5" />
                    회차별 {omrSeriesName} 성적 추이
                  </p>
                  <div className="flex items-center gap-2.5 text-[10.5px] font-bold text-[#71717A]">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 bg-[#111113] inline-block" /> 학생 점수
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 bg-[#D4D4D8] inline-block" /> 반 평균
                    </span>
                  </div>
                </div>

                <div
                  className="grid gap-3 items-end pt-2"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(2, omrAnalytics.trend.length)}, minmax(0, 1fr))`,
                  }}
                >
                  {omrAnalytics.trend.map((pt) => {
                    const stuH = Math.max(
                      10,
                      Math.round(((pt.score || 0) / Math.max(1, pt.maxScore)) * 100)
                    );
                    const avgH =
                      pt.classAvgScore !== null
                        ? Math.max(
                            10,
                            Math.round((pt.classAvgScore / Math.max(1, pt.maxScore)) * 100)
                          )
                        : 0;
                    return (
                      <div key={pt.id} className="flex flex-col items-center gap-1.5 tabular-nums">
                        <div className="flex items-end justify-center gap-1.5 h-[108px] w-full">
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-[11px] font-black text-[#111113]">
                              {pt.score}
                            </span>
                            <div
                              className="w-7 sm:w-8 bg-[#111113]"
                              style={{ height: `${stuH}px` }}
                            />
                          </div>
                          {pt.classAvgScore !== null && (
                            <div className="flex flex-col items-center gap-1">
                              <span className="text-[10.5px] font-bold text-[#71717A]">
                                {pt.classAvgScore}
                              </span>
                              <div
                                className="w-7 sm:w-8 bg-[#D4D4D8]"
                                style={{ height: `${avgH}px` }}
                              />
                            </div>
                          )}
                        </div>
                        <div className="text-center leading-tight">
                          <p className="text-[11px] font-black text-[#111113]">
                            {pt.shortTitle}
                          </p>
                          <p className="text-[10px] font-bold text-[#52525B]">
                            {pt.classRank !== null && pt.classCount > 0
                              ? `${pt.classRank}등/${pt.classCount}명`
                              : `/${pt.maxScore}점`}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                  {omrAnalytics.trend.length === 1 && (
                    <div className="flex flex-col items-center justify-end h-full pb-6 text-center border border-dashed border-[#E4E4E7] p-3">
                      <p className="text-[11px] font-bold text-[#A1A1AA]">다음 회차(2회~)</p>
                      <p className="text-[10px] text-[#A1A1AA] mt-0.5">
                        응시 시 추이 자동 누적
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* SECTION 03: VOCAB CUMULATIVE TREND (12/21~) */}
          {recentVocabChart.length > 0 && (
            <section className="px-5 py-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
                <h2 className="text-[15px] font-black tracking-tight flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4" />
                  {vocabSectionNo}. 단어 테스트 추이
                </h2>
                <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                  12/21~ · 통과 기준 90점
                </span>
              </div>

              <div className="relative pt-4 pb-2">
                <div
                  className="absolute left-0 right-0 border-t border-dashed border-[#A1A1AA] pointer-events-none flex justify-end"
                  style={{ bottom: "calc(38px + 0.9 * 110px)" }}
                >
                  <span className="text-[10px] font-bold text-[#71717A] bg-white px-1 -mt-2">
                    90점 기준
                  </span>
                </div>

                <div
                  className="grid gap-3 items-end"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(2, recentVocabChart.length)}, minmax(0, 1fr))`,
                  }}
                >
                  {recentVocabChart.map((rec) => {
                    const skipped = isVocabNotTaken(rec);
                    const score = rec.attendance === "absent" || skipped ? 0 : rec.vocab_score;
                    const barHeight = Math.max(8, Math.round((score / 100) * 110));
                    const passed = score >= 90;
                    return (
                      <div key={rec.id} className="flex flex-col items-center gap-1.5 tabular-nums">
                        <span
                          className={`text-[12px] font-black ${
                            rec.attendance === "absent" || skipped
                              ? "text-[#A1A1AA]"
                              : passed
                              ? "text-[#111113]"
                              : "text-[#B45309]"
                          }`}
                        >
                          {rec.attendance === "absent"
                            ? "결석"
                            : skipped
                            ? "미응시"
                            : `${score}`}
                        </span>
                        <div className="w-full h-[110px] flex items-end justify-center">
                          <div
                            className={`w-8 sm:w-10 transition-all ${
                              rec.attendance === "absent" || skipped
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
                            클리닉 {formatClinicGradeShort(rec.clinic_grade)}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                  {recentVocabChart.length === 1 && (
                    <div className="flex flex-col items-center justify-end h-[135px] pb-4 text-center border border-dashed border-[#E4E4E7] p-3">
                      <p className="text-[11px] font-bold text-[#A1A1AA]">다음 회차</p>
                      <p className="text-[10px] text-[#A1A1AA] mt-0.5">점수 자동 누적</p>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* SECTION 04: RECENT SESSION LEDGER (12/21~) */}
          {clinicRecordsDesc.length > 0 && (
            <section className="px-5 py-6 space-y-3">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b-[1.5px] border-[#111113]">
                <h2 className="text-[15px] font-black tracking-tight flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" />
                  {ledgerSectionNo}. 회차별 학습 기록
                </h2>
                <span className="text-[11px] font-bold text-[#71717A] tabular-nums">
                  {clinicRecordsDesc.length}회 기록
                </span>
              </div>

              <div className="divide-y divide-[#E9EBEF]">
                {clinicRecordsDesc.slice(0, 8).map((rec) => {
                  const skipped = isVocabNotTaken(rec);
                  return (
                    <div key={rec.id} className="py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-black text-[#111113]">
                            {formatKoreanShortDate(rec.record_date)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold flex-wrap justify-end">
                          <span className="px-1.5 py-0.5 bg-[#F4F4F5] text-[#111113]">
                            {ATTENDANCE_META[rec.attendance].label}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 ${
                              skipped
                                ? "bg-[#F4F4F5] text-[#71717A]"
                                : rec.vocab_score >= 90
                                ? "bg-[#EDF5F1] text-[#166534]"
                                : "bg-[#FBF5EC] text-[#92400E]"
                            }`}
                          >
                            {skipped
                              ? "단어 미응시"
                              : `단어 ${rec.vocab_score}점${
                                  rec.retest_completed && rec.retest_score
                                    ? ` → 재시 ${rec.retest_score}`
                                    : ""
                                }`}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 ${
                              rec.homework_status === "none"
                                ? "bg-[#F4F4F5] text-[#71717A]"
                                : "bg-[#F4F4F5] text-[#3F3F46]"
                            }`}
                          >
                            이전 수업 과제 {HOMEWORK_META[rec.homework_status].label}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 ${
                              rec.clinic_grade === "A"
                                ? "bg-[#111113] text-white"
                                : rec.clinic_grade === "B"
                                ? "bg-[#F4F4F5] text-[#111113]"
                                : rec.clinic_grade === "incomplete"
                                ? "bg-[#FBF5EC] text-[#92400E]"
                                : "bg-[#FCF2F1] text-[#DC2626]"
                            }`}
                          >
                            클리닉 {formatClinicGradeShort(rec.clinic_grade)}
                          </span>
                        </div>
                      </div>
                      {rec.memo?.trim() && (
                        <p className="text-[12px] text-[#52525B] leading-relaxed">
                          · {rec.memo.trim()}
                        </p>
                      )}
                    </div>
                  );
                })}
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
            입시는이쌤 고등부 영어 · 김웅기 영어
          </p>
          <p>
            궁금하신 점이나 상담 요청은 언제든 선생님 번호로 편하게 회신해 주세요.
          </p>
        </footer>
      </div>
    </div>
  );
}
