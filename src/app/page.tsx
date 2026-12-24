export const dynamic = "force-dynamic";

import Link from "next/link";
import { cookies } from "next/headers";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  BookMarked,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileWarning,
  FolderOpen,
  PlayCircle,
  QrCode,
  Sparkles,
} from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { HallOfFameSection, ExamHallOfFameItem } from "@/components/HallOfFameSection";
import { getClassDef, normalizeClassName, WK_CLASSES, WK_CLASS_IDS } from "@/lib/classes";
import {
  CLINIC_FEEDBACK_START_DATE,
  detectClinicFollowup,
  formatClinicFollowupLabel,
  formatKoreanShortDate,
  isVocabNotTaken,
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

function getDisplayClassBadge(
  targetClass: string | null | undefined,
  title: string | null | undefined
): string {
  if (targetClass && targetClass !== "all") return normalizeClassName(targetClass);
  const t = title || "";
  const mentioned = WK_CLASS_IDS.filter((id) => t.includes(id));
  if (mentioned.length === 1) return mentioned[0];
  return "전체";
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

  const isStudentLoggedIn = Boolean(studentId && !isAdmin && loggedStudentRealName);

  // Fetch student's own recent daily_records (for personal "오늘 내가 해야 할 일" board)
  let studentDailyRecords: DailyRecord[] = [];
  if (isStudentLoggedIn && studentId && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const adminDb = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
    const { data: myRecs } = await adminDb
      .from("daily_records")
      .select("*")
      .eq("student_id", studentId)
      .gte("record_date", CLINIC_FEEDBACK_START_DATE)
      .order("record_date", { ascending: false })
      .limit(12);
    studentDailyRecords = (myRecs as DailyRecord[]) || [];
  }

  const [
    { data: allNotices },
    { data: recentLectures },
    { data: recentResources },
    { data: activeExam },
    { data: activeHomeworks },
    { data: publishedExams },
  ] = await Promise.all([
    supabase
      .from("notices")
      .select("id, title, target_class, is_pinned, created_at")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("lectures")
      .select("id, title, video_url, target_class, created_at")
      .order("created_at", { ascending: false })
      .limit(12),
    supabase
      .from("resources")
      .select("id, title, target_class, created_at")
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
    supabase
      .from("exams")
      .select("id, title, exam_date, type")
      .eq("is_published", true)
      .or("type.is.null,type.neq.homework")
      .order("exam_date", { ascending: false }),
  ]);

  let examHallOfFameList: ExamHallOfFameItem[] = [];

  if (publishedExams && publishedExams.length > 0) {
    const examIds = publishedExams.map((e) => e.id);
    const [{ data: top5Submissions }, { data: allScores }] = await Promise.all([
      supabase
        .from("submissions")
        .select(
          "id, exam_id, student_id, student_name, score, total_points, percentage, rank, students(name, class_name, nickname, avatar_url)"
        )
        .in("exam_id", examIds)
        .gt("score", 0)
        .not("rank", "is", null)
        .neq("student_name", "김웅기")
        .lte("rank", 5)
        .order("rank", { ascending: true }),
      supabase
        .from("submissions")
        .select("exam_id, percentage")
        .in("exam_id", examIds)
        .gt("score", 0),
    ]);

    examHallOfFameList = publishedExams.map((exam) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const examRankings = (top5Submissions || []).filter((r: any) => r.exam_id === exam.id);
      const examScores = (allScores || [])
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((s: any) => s.exam_id === exam.id)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((s: any) => s.percentage);
      const examStats =
        examScores.length > 0
          ? {
              count: examScores.length,
              avg: Math.round(examScores.reduce((a, b) => a + b, 0) / examScores.length),
              max: Math.max(...examScores),
            }
          : { count: 0, avg: 0, max: 0 };

      return {
        exam,
        stats: examStats,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        rankings: examRankings as any,
      };
    });
  }

  const myClassDef = loggedStudentClass ? getClassDef(loggedStudentClass) : null;

  const visibleNotices = (allNotices || [])
    .filter((n) =>
      loggedStudentClass
        ? matchesStudentClass(n.target_class, n.title, loggedStudentClass)
        : true
    )
    .slice(0, 5);

  const visibleLectures = (recentLectures || [])
    .filter((l) =>
      loggedStudentClass
        ? matchesStudentClass(l.target_class, l.title, loggedStudentClass)
        : true
    )
    .slice(0, 3);

  const visibleResources = (recentResources || [])
    .filter((r) =>
      loggedStudentClass
        ? matchesStudentClass(r.target_class, r.title, loggedStudentClass)
        : true
    )
    .slice(0, 4);

  // Build personal To-Do items for logged-in student
  interface StudentTodoItem {
    id: string;
    tone: "rose" | "amber" | "indigo" | "sky" | "neutral";
    badge: string;
    title: string;
    detail: string;
    href: string;
    ctaLabel: string;
  }

  const personalTodos: StudentTodoItem[] = [];
  if (isStudentLoggedIn && studentId) {
    const latestRec = studentDailyRecords[0] || null;
    const pendingRetests = studentDailyRecords.filter(
      (r) =>
        r.attendance !== "absent" &&
        !isVocabNotTaken(r) &&
        r.retest_required &&
        !r.retest_completed
    );

    if (pendingRetests.length > 0) {
      const top = pendingRetests[0];
      const dt = formatKoreanShortDate(top.retest_date);
      const recDt = formatKoreanShortDate(top.record_date);
      personalTodos.push({
        id: "retest",
        tone: "rose",
        badge: "단어 재시험",
        title: dt
          ? `${dt} 단어 재시험 통과 필요 (${recDt} 1차 ${top.vocab_score}점)`
          : `단어 재시험 대상 (${recDt} 1차 ${top.vocab_score}점 · 90점 이상 통과)`,
        detail:
          pendingRetests.length > 1
            ? `미통과 단어 회차가 총 ${pendingRetests.length}건 있습니다. 단어 오답장에서 틀린 단어를 먼저 복습하세요.`
            : "내 단어 오답장에서 틀린 단어를 먼저 복습하고 재시험을 준비하세요.",
        href: `/vocab-wrongs/${studentId}`,
        ctaLabel: "단어 오답장 복습",
      });
    }

    if (
      latestRec &&
      latestRec.attendance !== "absent" &&
      (latestRec.clinic_grade === "incomplete" || latestRec.clinic_grade === "C") &&
      !latestRec.weekend_completed
    ) {
      const plan = detectClinicFollowup(latestRec.memo, latestRec.makeup_date);
      const label = formatClinicFollowupLabel(plan, latestRec.makeup_date);
      const recDt = formatKoreanShortDate(latestRec.record_date);
      personalTodos.push({
        id: "clinic-makeup",
        tone: "amber",
        badge: "클리닉 보완",
        title: label
          ? `${recDt} 클리닉 보완 — ${label}`
          : `${recDt} 클리닉 ${latestRec.clinic_grade === "incomplete" ? "미완료" : "C등급"} 보완 필요`,
        detail:
          plan === "homework"
            ? "남은 클리닉 분량을 과제로 마무리해서 다음 수업에 지참하세요."
            : plan === "before_next_class"
              ? "다음 수업 시작 전 일찍 등원해서 클리닉 보완을 마무리합니다."
              : plan === "next_class"
                ? "다음 정규 수업 시간에 미완료 클리닉 분량을 이어서 보완합니다."
                : "지정된 보완 일정에 맞춰 빠진 클리닉 분량을 마무리하세요.",
        href: "/student",
        ctaLabel: "내 클리닉 기록",
      });
    }

    if (
      latestRec &&
      latestRec.attendance !== "absent" &&
      (latestRec.homework_status === "partial" || latestRec.homework_status === "missing")
    ) {
      const recDt = formatKoreanShortDate(latestRec.record_date);
      personalTodos.push({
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
      personalTodos.push({
        id: "vocab-skip",
        tone: "indigo",
        badge: "단어 누적 응시",
        title: `${recDt} 단어 미응시 → 다음 수업 누적 범위 시험 준비`,
        detail: "워드마스터 수능 2000 해당 누적 Day 범위를 미리 암기해 오세요.",
        href: "/notice",
        ctaLabel: "단어 범위 확인",
      });
    }

    if (latestRec && latestRec.attendance === "absent") {
      const recDt = formatKoreanShortDate(latestRec.record_date);
      personalTodos.push({
        id: "absent-makeup",
        tone: "sky",
        badge: "결석 보강",
        title: `${recDt} 결석 수업 복습 영상 시청 & 필기 보완`,
        detail: "다음 등원 전까지 복습 영상을 시청하고 필기를 마무리해 오세요.",
        href: "/lecture",
        ctaLabel: "복습 영상 보기",
      });
    }

    // Always include latest class homework notice so student sees current homework immediately
    const latestHwNotice =
      visibleNotices.find((n) => n.title.includes("과제")) || visibleNotices[0];
    if (latestHwNotice) {
      personalTodos.push({
        id: `hw-notice-${latestHwNotice.id}`,
        tone: "neutral",
        badge: "이번 주 과제",
        title: latestHwNotice.title,
        detail: `${new Date(latestHwNotice.created_at).toLocaleDateString("ko-KR")} 게시 · 단어 범위, 교재 과제, 해설지 링크를 확인하세요.`,
        href: `/notice/${latestHwNotice.id}`,
        ctaLabel: "과제 자세히 보기",
      });
    }
  }

  const urgentTodoCount = personalTodos.filter((t) => t.tone !== "neutral").length;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="home" />

      <main className="flex-1">
        {isStudentLoggedIn && studentId ? (
          /* ═══════════════════════════════════════════════════════
             LOGGED-IN STUDENT VIEW: COMPACT "내 반 오늘의 허브"
          ═══════════════════════════════════════════════════════ */
          <section className="pt-8 sm:pt-12 pb-10 space-y-10">
            <div className="jp-container space-y-8">
              {/* Compact Personal Header */}
              <div className="bg-[#111113] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-white text-[11.5px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {loggedStudentClass} · {myClassDef?.label}
                    </span>
                    {myClassDef && (
                      <span className="text-[12px] text-white/65 wk-nums">
                        수업 {myClassDef.schedule}
                      </span>
                    )}
                  </div>
                  <h1 className="text-[24px] sm:text-[32px] font-black tracking-[-0.03em] leading-tight">
                    오직 {loggedStudentRealName}만을 위한 학습 플랫폼.
                  </h1>
                  <p className="text-[13px] sm:text-[14px] text-white/70">
                    입시는이쌤 김웅기T 고등부 영어 — OMR 채점, 단어 오답, 내 반 공지·복습 영상을 바로 확인하세요.
                  </p>
                </div>

                <Link
                  href="/student"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white hover:bg-[#E4E4E7] text-[#111113] text-[13.5px] font-black rounded-xl transition-colors shrink-0"
                >
                  <span>내 학습 리포트 · 성적</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>

              {/* PERSONAL TO-DO BOARD: 오늘 내가 해야 할 일 (재시험 · 보완 · 과제) */}
              <div className="border-2 border-[#111113] rounded-2xl p-5 sm:p-6 bg-white space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-5 h-5 text-[#111113]" />
                    <h2 className="text-[17px] font-black text-[#111113]">
                      {loggedStudentRealName}님이 지금 챙겨야 할 일
                    </h2>
                    {urgentTodoCount > 0 ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black">
                        필수 {urgentTodoCount}건
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        밀린 재시·보완 없음
                      </span>
                    )}
                  </div>
                  <Link
                    href="/student"
                    className="text-[12px] font-bold text-[#52525B] hover:text-[#111113]"
                  >
                    전체 학습 기록 보기 →
                  </Link>
                </div>

                {personalTodos.length === 0 ? (
                  <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 text-[13px] font-bold text-emerald-900">
                    현재 등록된 재시험이나 보완 과제가 없습니다! 수업 일정에 맞춰 꾸준히 학습해 주세요.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {personalTodos.map((todo) => {
                      const toneStyle =
                        todo.tone === "rose"
                          ? "bg-rose-50/70 border-rose-200 hover:border-rose-400"
                          : todo.tone === "amber"
                            ? "bg-amber-50/70 border-amber-200 hover:border-amber-400"
                            : todo.tone === "indigo"
                              ? "bg-indigo-50/70 border-indigo-200 hover:border-indigo-400"
                              : todo.tone === "sky"
                                ? "bg-sky-50/70 border-sky-200 hover:border-sky-400"
                                : "bg-[#FAFAFB] border-[#E4E4E7] hover:border-[#111113]";
                      const badgeStyle =
                        todo.tone === "rose"
                          ? "bg-rose-600 text-white"
                          : todo.tone === "amber"
                            ? "bg-amber-600 text-white"
                            : todo.tone === "indigo"
                              ? "bg-indigo-600 text-white"
                              : todo.tone === "sky"
                                ? "bg-sky-600 text-white"
                                : "bg-[#111113] text-white";

                      return (
                        <Link
                          key={todo.id}
                          href={todo.href}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border transition-all group ${toneStyle}`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black ${badgeStyle}`}
                              >
                                {todo.tone !== "neutral" && <AlertCircle className="w-3 h-3" />}
                                {todo.badge}
                              </span>
                              <span className="text-[14.5px] font-black text-[#111113]">
                                {todo.title}
                              </span>
                            </div>
                            <p className="text-[12.5px] text-[#52525B]">{todo.detail}</p>
                          </div>
                          <span className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-white border border-[#D4D4D8] group-hover:border-[#111113] text-[12px] font-black text-[#111113] shrink-0 w-fit">
                            {todo.ctaLabel}
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* First-Screen Quick Actions (4 Core Tasks) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <Link
                  href="/omr"
                  className="group p-4 sm:p-5 rounded-2xl border border-[#E4E4E7] hover:border-[#111113] bg-white transition-all flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-xl bg-[#111113] text-white inline-flex items-center justify-center">
                      <ClipboardCheck className="w-4 h-4" />
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-[#A1A1AA] group-hover:text-[#111113] transition-colors" />
                  </div>
                  <div>
                    <p className="text-[15px] font-black text-[#111113]">실시간 OMR 제출</p>
                    <p className="text-[12px] text-[#71717A] mt-0.5">
                      제출 즉시 채점 · 정답 해설 확인
                    </p>
                  </div>
                </Link>

                <Link
                  href="/vocab-check"
                  className="group p-4 sm:p-5 rounded-2xl border border-[#E4E4E7] hover:border-[#111113] bg-white transition-all flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-xl bg-[#111113] text-white inline-flex items-center justify-center">
                      <QrCode className="w-4 h-4" />
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-[#A1A1AA] group-hover:text-[#111113] transition-colors" />
                  </div>
                  <div>
                    <p className="text-[15px] font-black text-[#111113]">단어 오답 입력</p>
                    <p className="text-[12px] text-[#71717A] mt-0.5">
                      단어시험 틀린 번호 빠른 기록
                    </p>
                  </div>
                </Link>

                <Link
                  href={`/vocab-wrongs/${studentId}`}
                  className="group p-4 sm:p-5 rounded-2xl border border-[#E4E4E7] hover:border-[#111113] bg-white transition-all flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-xl bg-[#F4F4F5] text-[#111113] inline-flex items-center justify-center">
                      <BookMarked className="w-4 h-4" />
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-[#A1A1AA] group-hover:text-[#111113] transition-colors" />
                  </div>
                  <div>
                    <p className="text-[15px] font-black text-[#111113]">내 단어 오답장</p>
                    <p className="text-[12px] text-[#71717A] mt-0.5">
                      틀린 단어 복습 · 개인 시험지 PDF
                    </p>
                  </div>
                </Link>

                <Link
                  href={`/wrong-notes/${studentId}`}
                  className="group p-4 sm:p-5 rounded-2xl border border-[#E4E4E7] hover:border-[#111113] bg-white transition-all flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-xl bg-[#F4F4F5] text-[#111113] inline-flex items-center justify-center">
                      <FileWarning className="w-4 h-4" />
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-[#A1A1AA] group-hover:text-[#111113] transition-colors" />
                  </div>
                  <div>
                    <p className="text-[15px] font-black text-[#111113]">내 문제 오답장</p>
                    <p className="text-[12px] text-[#71717A] mt-0.5">
                      OMR 오답 문항 · 유형 모아보기
                    </p>
                  </div>
                </Link>
              </div>

              {/* My Class Latest Notices + Videos & Resources Bento */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left 7 cols: My Class Notices & Homework */}
                <div className="lg:col-span-7 border border-[#E4E4E7] rounded-2xl p-5 sm:p-6 bg-white space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#111113]" />
                      <h2 className="text-[16px] font-black text-[#111113]">
                        {loggedStudentClass} 최신 과제 · 공지
                      </h2>
                    </div>
                    <Link
                      href="/notice"
                      className="text-[12.5px] font-bold text-[#52525B] hover:text-[#111113]"
                    >
                      전체 보기 →
                    </Link>
                  </div>

                  {visibleNotices.length === 0 ? (
                    <p className="text-[13px] text-[#71717A] py-6">
                      등록된 공지사항이 없습니다.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F1F1F4]">
                      {visibleNotices.map((notice) => {
                        const badge = getDisplayClassBadge(notice.target_class, notice.title);
                        return (
                          <Link
                            key={notice.id}
                            href={`/notice/${notice.id}`}
                            className="flex items-center justify-between gap-3 py-3.5 group"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5">
                                {notice.is_pinned && (
                                  <span className="px-1.5 py-0.5 bg-[#111113] text-white text-[10px] font-bold rounded">
                                    중요
                                  </span>
                                )}
                                <span className="px-1.5 py-0.5 bg-[#F4F4F5] text-[#52525B] text-[10.5px] font-bold rounded">
                                  {badge}
                                </span>
                                <span className="text-[11.5px] text-[#71717A] wk-nums">
                                  {new Date(notice.created_at).toLocaleDateString("ko-KR")}
                                </span>
                              </div>
                              <p className="text-[14.5px] font-bold text-[#111113] group-hover:underline truncate">
                                {notice.title}
                              </p>
                            </div>
                            <ArrowUpRight className="w-4 h-4 text-[#A1A1AA] group-hover:text-[#111113] shrink-0" />
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right 5 cols: My Class Lectures & Resources */}
                <div className="lg:col-span-5 space-y-5">
                  <div className="border border-[#E4E4E7] rounded-2xl p-5 bg-white space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <PlayCircle className="w-4 h-4 text-[#111113]" />
                        <h2 className="text-[15px] font-black text-[#111113]">
                          {loggedStudentClass} 복습 영상
                        </h2>
                      </div>
                      <Link
                        href="/lecture"
                        className="text-[12px] font-bold text-[#52525B] hover:text-[#111113]"
                      >
                        전체 →
                      </Link>
                    </div>
                    {visibleLectures.length === 0 ? (
                      <p className="text-[12.5px] text-[#71717A] py-3">
                        등록된 복습 영상이 없습니다.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {visibleLectures.map((lec) => (
                          <Link
                            key={lec.id}
                            href="/lecture"
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAFAFB] hover:bg-[#F4F4F5] transition-colors"
                          >
                            <span className="text-[13px] font-bold text-[#111113] truncate">
                              {lec.title}
                            </span>
                            <span className="text-[11px] text-[#71717A] shrink-0 wk-nums">
                              {new Date(lec.created_at).toLocaleDateString("ko-KR")}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border border-[#E4E4E7] rounded-2xl p-5 bg-white space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FolderOpen className="w-4 h-4 text-[#111113]" />
                        <h2 className="text-[15px] font-black text-[#111113]">
                          {loggedStudentClass} 해설지 · 자료실
                        </h2>
                      </div>
                      <Link
                        href="/resources"
                        className="text-[12px] font-bold text-[#52525B] hover:text-[#111113]"
                      >
                        전체 →
                      </Link>
                    </div>
                    {visibleResources.length === 0 ? (
                      <p className="text-[12.5px] text-[#71717A] py-3">
                        등록된 학습 자료가 없습니다.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {visibleResources.map((res) => (
                          <Link
                            key={res.id}
                            href="/resources"
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAFAFB] hover:bg-[#F4F4F5] transition-colors"
                          >
                            <span className="text-[13px] font-bold text-[#111113] truncate">
                              {res.title}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : (
          /* ═══════════════════════════════════════════════════════
             GUEST / ADMIN PREVIEW VIEW: CLEAN SWISS EDITORIAL HERO
          ═══════════════════════════════════════════════════════ */
          <section className="bg-white pt-12 sm:pt-20 pb-12 sm:pb-16">
            <div className="jp-container">
              {loggedStudentName && (
                <div className="mb-5">
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-2 px-3 py-1 wk-chip-live text-[12px] font-semibold"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#789B86]" />
                    <span>{loggedStudentName} 접속 중 · 관리자 콘솔로 이동 →</span>
                  </Link>
                </div>
              )}

              <div className="w-full">
                <h1 className="jp-hero-wordmark">
                  WOONGKEY
                  <br />
                  ENGLISH
                </h1>
              </div>

              <p className="mt-8 sm:mt-12 max-w-[780px] jp-display-title">
                오직 {loggedStudentRealName || "학생 여러분"}만을 위한
                <br />
                학습 플랫폼.
              </p>

              <p className="mt-5 text-[15px] sm:text-[16px] leading-[26px] text-[#777777] max-w-[640px]">
                입시는이쌤 김웅기T 고등부 영어 학습 포털
                <br />
                — 실시간 시험·과제 채점, 성적 추이, 반별 자료 및 복습 영상
              </p>

              <div className="mt-10 sm:mt-14 flex items-center gap-3 sm:gap-4 flex-wrap">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#111113] hover:bg-[#333333] text-white text-[14.5px] font-bold rounded-lg transition-colors"
                >
                  <span>학생 로그인 (번호 뒷 4자리)</span>
                  <ArrowUpRight className="w-4 h-4" strokeWidth={1.7} />
                </Link>
                <Link
                  href="/omr"
                  className="inline-flex items-center gap-2 px-4 py-3 border border-[#111113] hover:bg-[#111113] hover:text-white text-[#111113] text-[14px] font-bold rounded-lg transition-colors"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>실시간 OMR 제출</span>
                </Link>
                <Link
                  href="/vocab-check"
                  className="inline-flex items-center gap-2 px-4 py-3 border border-[#D4D4D8] hover:border-[#111113] text-[#111113] text-[14px] font-bold rounded-lg transition-colors"
                >
                  <QrCode className="w-4 h-4" />
                  <span>단어 오답 입력</span>
                </Link>
                <Link
                  href="/guide"
                  className="inline-flex items-center gap-1.5 px-3 py-3 text-[14px] font-semibold text-[#71717A] hover:text-[#111113] transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>이용 가이드</span>
                </Link>
              </div>

              {/* 4-Class Swiss Hairline Timetable Strip */}
              <div
                className="mt-14 sm:mt-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-b border-[#DDDDDD]"
                aria-label="반별 수업 시간표"
              >
                {WK_CLASSES.map((cls, idx) => (
                  <Link
                    key={cls.id}
                    href={`/notice?class=${encodeURIComponent(cls.id)}`}
                    className={`py-5 px-0 sm:px-6 lg:px-7 flex flex-col justify-end min-h-[112px] border-b lg:border-b-0 border-[#DDDDDD] last:border-b-0 hover:bg-[#FAFAFB] transition-colors ${
                      idx < WK_CLASSES.length - 1 ? "lg:border-r lg:border-[#DDDDDD]" : ""
                    } ${idx % 2 === 0 ? "sm:border-r sm:border-[#DDDDDD]" : ""} ${
                      idx === 0 ? "lg:pl-0" : ""
                    }`}
                  >
                    <span className="text-[12.5px] text-[#777777] mb-1.5">
                      {cls.id} · 김웅기T
                    </span>
                    <span className="text-[16px] font-bold text-[#111113] mb-1">
                      {cls.label}
                    </span>
                    <span className="text-[13px] leading-[19px] text-[#3F3F46] wk-nums">
                      {cls.schedule}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── ACTIVE EXAM (only rendered when actually live) ── */}
        {activeExam && (
          <section id="live-exam" className="pt-8 sm:pt-12">
            <div className="jp-container">
              <div className="flex items-center justify-between pb-5 border-b border-[#DDDDDD] gap-4">
                <span className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
                  LIVE EXAM
                </span>
                <span className="inline-flex items-center justify-center px-3 py-1.5 bg-[#111113] text-white text-[12px] wk-nums">
                  1 ACTIVE
                </span>
              </div>

              <article className="py-7 border-b border-[#DDDDDD] grid grid-cols-1 lg:grid-cols-[180px_1fr_220px] gap-5 items-start">
                <div className="wk-display text-[15px] text-[#111113] wk-nums">01</div>
                <div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center px-3 py-1 rounded-full wk-chip-live text-[12px] font-medium">
                      NOW TESTING
                    </span>
                    {activeExam.target_class && (
                      <span className="text-[12px] tracking-[0.05em] uppercase text-[#777777]">
                        {activeExam.target_class === "all" ? "WK-ALL" : activeExam.target_class}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-4 jp-display-title">{activeExam.title}</h2>
                </div>
                <div className="lg:text-right flex flex-col lg:items-end">
                  <div className="wk-display text-[15px] text-[#111113] wk-nums">
                    {new Date(activeExam.exam_date).toLocaleDateString("ko-KR", {
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                    })}
                  </div>
                  <Link
                    href={`/exam/${activeExam.id}`}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#111113] hover:bg-[#444444] text-white text-[14px] transition-colors w-fit"
                  >
                    <span>시험 응시하기</span>
                    <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
                  </Link>
                </div>
              </article>
            </div>
          </section>
        )}

        {/* ── ACTIVE HOMEWORK (only rendered when actually live) ── */}
        {activeHomeworks && activeHomeworks.length > 0 && (
          <section id="homework" className="pt-14 sm:pt-20">
            <div className="jp-container">
              <div className="flex items-center justify-between pb-5 border-b border-[#DDDDDD] gap-4">
                <span className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
                  ACTIVE HOMEWORK
                </span>
                <span className="inline-flex items-center justify-center px-3 py-1.5 bg-[#111113] text-white text-[12px] wk-nums">
                  {activeHomeworks.length}
                </span>
              </div>

              <div className="pt-2">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {activeHomeworks.map((hw: any, idx: number) => {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const qNums: number[] = (hw.questions || []).map((q: any) => q.question_number);
                  const min = qNums.length > 0 ? Math.min(...qNums) : null;
                  const max = qNums.length > 0 ? Math.max(...qNums) : null;
                  return (
                    <article
                      key={hw.id}
                      className="py-6 border-b border-[#DDDDDD] grid grid-cols-1 lg:grid-cols-[180px_1fr_200px] gap-5 items-start"
                    >
                      <div className="wk-display text-[15px] text-[#111113] wk-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </div>
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center px-3 py-1 rounded-full wk-chip-amber text-[12px] font-medium">
                            OPEN
                          </span>
                          {min !== null && (
                            <span className="text-[12px] tracking-[0.05em] text-[#777777] wk-nums">
                              #{min} – #{max}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-3 jp-display-title">{hw.title}</h3>
                        <Link
                          href={`/homework/${hw.id}`}
                          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-[#111113] hover:bg-[#444444] text-white text-[14px] transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                          <span>과제 제출하기</span>
                        </Link>
                      </div>
                      <div className="lg:text-right wk-display text-[14px] text-[#111113] wk-nums">
                        {hw.exam_date
                          ? new Date(hw.exam_date).toLocaleDateString("ko-KR", {
                              year: "numeric",
                              month: "2-digit",
                              day: "2-digit",
                            })
                          : ""}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ── HALL OF FAME (only if published exams exist) ── */}
        {examHallOfFameList.length > 0 && <HallOfFameSection examList={examHallOfFameList} />}

        {/* ── GUEST NOTICES PREVIEW ── */}
        {!isStudentLoggedIn && visibleNotices.length > 0 && (
          <section id="notices" className="pt-12 sm:pt-16 pb-6">
            <div className="jp-container">
              <div className="flex items-center justify-between pb-5 border-b border-[#DDDDDD] gap-4">
                <span className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
                  RECENT NOTICES
                </span>
                <Link
                  href="/notice"
                  className="inline-flex items-center gap-1 text-[13px] font-bold text-[#111113] hover:opacity-70 transition-opacity"
                >
                  <span>전체 공지 보기</span>
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.6} />
                </Link>
              </div>

              <div className="divide-y divide-[#EEEEEE]">
                {visibleNotices.map((notice) => {
                  const badge = getDisplayClassBadge(notice.target_class, notice.title);
                  return (
                    <Link
                      key={notice.id}
                      href={`/notice/${notice.id}`}
                      className="grid grid-cols-1 lg:grid-cols-[200px_1fr_28px] gap-2 lg:gap-5 items-baseline py-5 group"
                    >
                      <div className="flex items-center gap-2 wk-nums">
                        {notice.is_pinned && (
                          <span className="px-2 py-0.5 bg-[#111113] text-white text-[10px] font-bold">
                            중요
                          </span>
                        )}
                        <span className="px-2 py-0.5 bg-[#F4F4F5] text-[#52525B] text-[11px] font-bold">
                          {badge}
                        </span>
                        <span className="wk-display text-[13px] text-[#777777]">
                          {new Date(notice.created_at).toLocaleDateString("ko-KR")}
                        </span>
                      </div>
                      <span className="text-[18px] sm:text-[22px] font-bold tracking-[-0.02em] text-[#111113] group-hover:translate-x-1 transition-transform">
                        {notice.title}
                      </span>
                      <ArrowUpRight
                        className="hidden lg:block w-4 h-4 text-[#777777] group-hover:text-[#111113] justify-self-end"
                        strokeWidth={1.5}
                      />
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
