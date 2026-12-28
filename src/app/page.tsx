export const dynamic = "force-dynamic";

import Link from "next/link";
import { cookies } from "next/headers";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { GuestInlineLogin } from "@/components/GuestInlineLogin";
import {
  StudentHomeHub,
  type StudentHomeworkCardData,
  type StudentPersonalAlert,
} from "@/components/StudentHomeHub";
import { getClassDef, normalizeClassName, WK_CLASS_IDS } from "@/lib/classes";
import type { OmrSubmissionRow } from "@/lib/omr-sets";
import {
  getNextClassSchedule,
  matchHomeworkOmrSubmission,
  parseNoticeToHomeworkPlan,
} from "@/lib/student-homework";
import {
  CLINIC_FEEDBACK_START_DATE,
  detectClinicFollowup,
  formatClinicFollowupLabel,
  formatKoreanShortDate,
  isVocabNotTaken,
  resolveRecordVocabRange,
  type DailyRecord,
} from "@/lib/wk-ops";

function matchesStudentClass(
  targetClass: string | null | undefined,
  title: string | null | undefined,
  myClass: string
): boolean {
  if (targetClass && targetClass !== "all") {
    return normalizeClassName(targetClass) === myClass;
  }
  const t = title || "";
  const mentioned = WK_CLASS_IDS.filter((id) => t.includes(id));
  if (mentioned.length > 0) {
    return mentioned.includes(myClass as (typeof WK_CLASS_IDS)[number]);
  }
  return true;
}

export default async function HomePage() {
  const cookieStore = await cookies();
  const studentId = cookieStore.get("student_id")?.value;
  const adminAuth = cookieStore.get("admin_auth")?.value;
  const adminRole = cookieStore.get("admin_role")?.value;
  const isAdmin = studentId === "__admin__" || adminAuth === "1";

  const supabase = await createClient();

  let loggedStudentName: string | null = null;
  let loggedStudentRealName: string | null = null;
  let loggedStudentClass: string | null = null;

  if (isAdmin) {
    loggedStudentName = adminRole === "assistant" ? "조교T" : "김웅기T";
    loggedStudentRealName = loggedStudentName;
  } else if (studentId) {
    const { data: st } = await supabase
      .from("students")
      .select("name, nickname, class_name")
      .eq("id", studentId)
      .single();
    if (st) {
      loggedStudentName = st.nickname || st.name;
      loggedStudentRealName = st.name;
      loggedStudentClass = normalizeClassName(st.class_name);
    }
  }

  const isStudentLoggedIn = Boolean(
    studentId && !isAdmin && loggedStudentRealName && loggedStudentClass
  );

  // Guest / Admin view: crisp inline student login card
  if (!isStudentLoggedIn || !studentId || !loggedStudentRealName || !loggedStudentClass) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#111113] selection:bg-[#111113] selection:text-white">
        <SiteNav active="home" />
        <main className="flex-1">
          <GuestInlineLogin adminName={isAdmin ? loggedStudentName : null} />
        </main>
        <SiteFooter />
      </div>
    );
  }

  // Logged-in Student: Fetch personal records, OMR submissions, class notices & lectures
  const adminDb = process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createSupabaseAdmin(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      )
    : null;

  const [
    { data: myRecsRaw },
    { data: myOmrRaw },
    { data: allNotices },
    { data: recentLectures },
    { data: activeExam },
    { data: activeHomeworks },
  ] = await Promise.all([
    adminDb
      ? adminDb
          .from("daily_records")
          .select("*")
          .eq("student_id", studentId)
          .gte("record_date", CLINIC_FEEDBACK_START_DATE)
          .order("record_date", { ascending: false })
          .limit(12)
      : Promise.resolve({ data: [] }),
    adminDb
      ? adminDb
          .from("omr_submissions")
          .select("*")
          .eq("student_name", loggedStudentRealName)
          .order("submitted_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] }),
    supabase
      .from("notices")
      .select("id, title, content, target_class, is_pinned, created_at")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("lectures")
      .select("id, title, video_url, target_class, created_at")
      .order("created_at", { ascending: false })
      .limit(12),
    supabase
      .from("exams")
      .select("*")
      .eq("is_active", true)
      .neq("type", "homework")
      .order("exam_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("exams")
      .select("*, questions(question_number)")
      .eq("is_active", true)
      .eq("type", "homework")
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("exam_date", { ascending: false }),
  ]);

  const studentDailyRecords = (myRecsRaw as DailyRecord[]) || [];

  // Prefer OMR submissions matching student's class (fallback to name match)
  const rawOmrList = (myOmrRaw as OmrSubmissionRow[]) || [];
  const exactClassOmr = rawOmrList.filter(
    (s) => normalizeClassName(s.class_name) === loggedStudentClass
  );
  const studentOmrSubmissions = exactClassOmr.length > 0 ? exactClassOmr : rawOmrList;

  const myClassDef = getClassDef(loggedStudentClass);
  const nextClass = getNextClassSchedule(loggedStudentClass);

  // Find latest class homework notice (prefer pinned or newest notice containing "과제")
  const classNotices = (allNotices || []).filter((n) =>
    matchesStudentClass(n.target_class, n.title, loggedStudentClass)
  );
  const latestHwNotice =
    classNotices.find((n) => n.title.includes("과제")) || classNotices[0] || null;

  const parsedPlan = latestHwNotice
    ? parseNoticeToHomeworkPlan(latestHwNotice, loggedStudentClass)
    : null;

  const homeworkCards: StudentHomeworkCardData[] = (parsedPlan?.items || []).map((item) => ({
    item,
    omrStatus: matchHomeworkOmrSubmission(item, studentOmrSubmissions),
  }));

  // Latest class review video (prefer lectures table, fallback to notice video URL)
  const classLectures = (recentLectures || []).filter((l) =>
    matchesStudentClass(l.target_class, l.title, loggedStudentClass)
  );
  const newestLecture = classLectures[0] || null;
  const latestVideo = newestLecture
    ? {
        id: newestLecture.id,
        title: newestLecture.title,
        videoUrl: newestLecture.video_url,
        createdAt: newestLecture.created_at,
      }
    : parsedPlan?.videoUrl
      ? {
          id: "notice-video",
          title: `${loggedStudentClass} 최근 수업 복습 영상`,
          videoUrl: parsedPlan.videoUrl,
          createdAt: parsedPlan.noticeCreatedAt,
        }
      : null;

  // Build personal alerts (only urgent/overdue personal follow-ups)
  const personalAlerts: StudentPersonalAlert[] = [];
  const latestRec = studentDailyRecords[0] || null;

  const pendingRetests = studentDailyRecords.filter(
    (r) =>
      r.retest_required &&
      !r.retest_completed &&
      (r.attendance === "absent" || !isVocabNotTaken(r))
  );

  if (pendingRetests.length > 0) {
    const top = pendingRetests[0];
    const dt = formatKoreanShortDate(top.retest_date);
    const dt2 = formatKoreanShortDate(top.retest2_date);
    const recDt = formatKoreanShortDate(top.record_date);
    const vocabRange = resolveRecordVocabRange(top);
    const rangeTag = vocabRange ? ` [${vocabRange}]` : "";
    const isAbsentRetest = top.attendance === "absent";
    const isSecondRetest =
      top.retest_score !== null && top.retest_score !== undefined && top.retest_score < 90;
    personalAlerts.push({
      id: "retest",
      tone: "rose",
      badge: isSecondRetest
        ? `단어 재재시${vocabRange ? ` · ${vocabRange}` : ""}`
        : isAbsentRetest
          ? `결석 · 단어 보충${vocabRange ? ` · ${vocabRange}` : ""}`
          : `단어 재시험${vocabRange ? ` · ${vocabRange}` : ""}`,
      title: isSecondRetest
        ? dt2
          ? `${dt2} 단어 재재시${rangeTag} 통과 필요 (재시험 ${top.retest_score}점 미통과)`
          : `단어 재재시${rangeTag} 대상 (재시험 ${top.retest_score}점 · 90점 통과)`
        : isAbsentRetest
          ? dt
            ? `${dt} 결석분 단어 시험${rangeTag} 보충 필요 (${recDt} 결석)`
            : `${recDt} 결석분 단어 시험${rangeTag} 보충 필요 (90점 통과)`
          : dt
            ? `${dt} 단어 재시험${rangeTag} 통과 필요 (${recDt} 1차 ${top.vocab_score}점)`
            : `단어 재시험${rangeTag} 대상 (${recDt} 1차 ${top.vocab_score}점 · 90점 통과)`,
      detail: isSecondRetest
        ? `${vocabRange ? `범위(${vocabRange})에서 ` : ""}1차 재시험 기준 점수에 조금 못 미쳤어요. 틀린 단어를 한 번 더 집중 암기해서 재재시에서 꼭 통과해요!`
        : isAbsentRetest
          ? `결석한 회차의 단어 시험${vocabRange ? `(${vocabRange})` : ""}을 보충 응시해야 해요. 해당 범위를 미리 암기해 오세요.`
          : pendingRetests.length > 1
            ? `미통과 회차가 총 ${pendingRetests.length}건 있어요. 내 단어 오답장에서 틀린 단어를 먼저 복습하세요.`
            : `${vocabRange ? `범위(${vocabRange}) ` : ""}틀린 단어를 내 단어 오답장에서 먼저 복습하고 재시험을 준비하세요.`,
      href: isAbsentRetest && !isSecondRetest ? "/notice" : `/vocab-wrongs/${studentId}`,
      ctaLabel: isAbsentRetest && !isSecondRetest ? "단어 범위 확인" : "단어 오답장 복습",
    });
  }

  if (
    latestRec &&
    ((latestRec.attendance !== "absent" &&
      (latestRec.clinic_grade === "incomplete" || latestRec.clinic_grade === "C")) ||
      (latestRec.attendance === "absent" && latestRec.clinic_grade === "incomplete")) &&
    !latestRec.weekend_completed
  ) {
    const plan = detectClinicFollowup(latestRec.memo, latestRec.makeup_date);
    const label = formatClinicFollowupLabel(plan, latestRec.makeup_date);
    const recDt = formatKoreanShortDate(latestRec.record_date);
    const isAbsentClinic = latestRec.attendance === "absent";
    const hasWeeklyNote = (latestRec.memo || "").includes("주간테스트");
    personalAlerts.push({
      id: "clinic-makeup",
      tone: "amber",
      badge: isAbsentClinic
        ? "결석 · 클리닉 보충"
        : hasWeeklyNote
          ? "클리닉 · 주간테스트 오답"
          : "클리닉 보완",
      title: isAbsentClinic
        ? label
          ? `${recDt} 결석 클리닉 · 주간테스트 보충 — ${label}`
          : `${recDt} 결석분 클리닉 · 주간테스트 보충 필요`
        : label
          ? `${recDt} ${hasWeeklyNote ? "클리닉 + 주간테스트 오답" : "클리닉 보완"} — ${label}`
          : `${recDt} 클리닉 ${latestRec.clinic_grade === "incomplete" ? "미완료" : "C등급"} 보완 필요`,
      detail: isAbsentClinic
        ? "결석한 회차의 클리닉 및 주간테스트 보충이 필요해요. 복습 영상 시청 후 안내된 일정에 맞춰 보충을 진행하세요."
        : hasWeeklyNote
          ? "미완료 클리닉과 주간테스트 오답을 해설지 PDF를 참고해 완료한 뒤 다음 수업에 지참하세요."
          : plan === "homework"
            ? "남은 클리닉 분량을 과제로 마무리해서 다음 수업에 지참하세요."
            : plan === "before_next_class"
              ? "다음 수업 시작 전 일찍 등원해서 클리닉 보완을 마무리합니다."
              : plan === "next_class"
                ? "다음 정규 수업 시간에 미완료 클리닉 분량을 이어서 보완합니다."
                : "지정된 일정에 맞춰 빠진 클리닉 분량을 마무리해서 지참하세요.",
      href: parsedPlan?.pdfLinks?.[0]?.url ? "/resources" : "/student",
      ctaLabel: parsedPlan?.pdfLinks?.[0]?.url ? "해설지 PDF 보기" : "내 클리닉 기록",
    });
  }

  if (
    latestRec &&
    latestRec.attendance !== "absent" &&
    (latestRec.homework_status === "partial" || latestRec.homework_status === "missing")
  ) {
    const recDt = formatKoreanShortDate(latestRec.record_date);
    personalAlerts.push({
      id: "prev-hw",
      tone: "amber",
      badge: "이전 과제 보완",
      title: `${recDt} 이전 수업 과제 ${latestRec.homework_status === "missing" ? "미제출" : "미흡"} 분량 마무리`,
      detail: "밀린 과제 풀이·채점·오답 정리까지 마쳐 다음 수업에 지참하세요.",
      href: "/notice",
      ctaLabel: "과제 공지 확인",
    });
  }

  if (latestRec && latestRec.attendance !== "absent" && isVocabNotTaken(latestRec)) {
    const recDt = formatKoreanShortDate(latestRec.record_date);
    personalAlerts.push({
      id: "vocab-skip",
      tone: "indigo",
      badge: "단어 누적 응시",
      title: `${recDt} 단어 미응시 → 다음 수업 누적 범위 시험 준비`,
      detail: "워드마스터 수능 2000 누적 Day 범위를 미리 암기해 오세요.",
      href: "/notice",
      ctaLabel: "단어 범위 확인",
    });
  }

  if (latestRec && latestRec.attendance === "absent") {
    const recDt = formatKoreanShortDate(latestRec.record_date);
    personalAlerts.push({
      id: "absent-makeup",
      tone: "sky",
      badge: "결석 보강",
      title: `${recDt} 결석 수업 복습 영상 시청 & 필기 보완`,
      detail: "다음 등원 전까지 복습 영상을 시청하고 필기를 마무리해 오세요.",
      href: "/lecture",
      ctaLabel: "복습 영상 보기",
    });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="home" />

      <main className="flex-1">
        <StudentHomeHub
          studentId={studentId}
          studentName={loggedStudentRealName}
          className={loggedStudentClass}
          classLabel={myClassDef.label}
          nextClass={nextClass}
          dueLabel={parsedPlan?.dueLabel || ""}
          noticeId={parsedPlan?.noticeId || null}
          noticeTitle={parsedPlan?.noticeTitle || null}
          personalAlerts={personalAlerts}
          homeworkCards={homeworkCards}
          pdfLinks={parsedPlan?.pdfLinks || []}
          latestVideo={latestVideo}
        />

        {/* Legacy Active Exam / Online Homework (only shown when explicitly active) */}
        {activeExam && (
          <section className="pb-6">
            <div className="jp-container max-w-3xl">
              <div className="bg-white rounded-2xl border-2 border-[#111113] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                    진행 중인 시험
                  </span>
                  <h2 className="text-[18px] font-black text-[#111113]">{activeExam.title}</h2>
                </div>
                <Link
                  href={`/exam/${activeExam.id}`}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#111113] hover:bg-[#27272A] text-white text-[13.5px] font-black shrink-0"
                >
                  <span>시험 응시하기</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </section>
        )}

        {activeHomeworks && activeHomeworks.length > 0 && (
          <section className="pb-6">
            <div className="jp-container max-w-3xl space-y-2.5">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {activeHomeworks.map((hw: any) => (
                <div
                  key={hw.id}
                  className="bg-white rounded-2xl border border-[#E4E4E7] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-black">
                      온라인 과제
                    </span>
                    <h3 className="text-[16px] font-black text-[#111113]">{hw.title}</h3>
                  </div>
                  <Link
                    href={`/homework/${hw.id}`}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#111113] hover:bg-[#27272A] text-white text-[13px] font-black shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>과제 제출하기</span>
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
