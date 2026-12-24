import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { normalizeClassName, WK_CLASS_IDS } from "@/lib/classes";
import { getOmrExamSet, type OmrSubmissionRow } from "@/lib/omr-sets";
import {
  matchHomeworkOmrSubmission,
  parseNoticeToHomeworkPlan,
} from "@/lib/student-homework";
import { getStudentDateStatus, type OnboardingState } from "@/lib/wk-ops";

function getAdminDb() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

async function isAdminAuthenticated() {
  const cookieStore = await cookies();
  const adminAuth = cookieStore.get("admin_auth")?.value;
  const studentId = cookieStore.get("student_id")?.value;
  return Boolean(adminAuth === "1" || studentId === "__admin__");
}

function getKstTodayIso(): string {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

function matchesNoticeClass(
  targetClass: string | null | undefined,
  title: string | null | undefined,
  cls: string
): boolean {
  if (targetClass && targetClass !== "all") {
    return normalizeClassName(targetClass) === cls;
  }
  const t = title || "";
  const mentioned = WK_CLASS_IDS.filter((id) => t.includes(id));
  if (mentioned.length > 0) {
    return mentioned.includes(cls as (typeof WK_CLASS_IDS)[number]);
  }
  return false;
}

interface RosterStudent {
  id: string;
  name: string;
  class_name: string | null;
  onboarding?: OnboardingState | null;
  memo?: string | null;
}

export interface MissingHomeworkOmrItem {
  id: string;
  className: string;
  examKey: string;
  examTitle: string;
  bookTitle: string;
  scopeLabel: string;
  dueLabel: string;
  noticeTitle: string;
  totalCount: number;
  submittedCount: number;
  missingCount: number;
  missingStudents: Array<{ id: string; name: string; className: string }>;
  preEnrollmentCount: number;
  adminHref: string;
  studentOmrHref: string;
}

export interface MissingVocabQrItem {
  sessionId: string;
  title: string;
  className: string;
  testDate: string;
  isActive: boolean;
  totalQuestions: number;
  passScore: number;
  totalCount: number;
  submittedCount: number;
  missingCount: number;
  missingStudents: Array<{ id: string; name: string; className: string }>;
  preEnrollmentCount: number;
  adminHref: string;
  studentQrHref: string;
}

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  try {
    const dateParam = request.nextUrl.searchParams.get("date");
    const todayIso = getKstTodayIso();
    const targetDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayIso;

    const db = getAdminDb();

    const [
      { data: studentsRaw, error: stuErr },
      { data: noticesRaw },
      { data: omrSubsRaw },
      { data: vocabSessionsRaw },
    ] = await Promise.all([
      db
        .from("students")
        .select("id, name, class_name, onboarding, memo")
        .order("class_name", { ascending: true })
        .order("name", { ascending: true }),
      db
        .from("notices")
        .select("id, title, content, target_class, is_pinned, created_at")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(30),
      db
        .from("omr_submissions")
        .select(
          "id, exam_key, exam_title, scope_label, class_name, student_name, score, max_score, wrong_count, percentage, submitted_at"
        )
        .order("submitted_at", { ascending: false })
        .limit(500),
      db
        .from("vocab_check_sessions")
        .select("id, title, class_name, test_date, total_questions, pass_score, is_active, created_at")
        .order("test_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    if (stuErr) {
      return NextResponse.json({ error: stuErr.message }, { status: 500 });
    }

    const students = (studentsRaw || []) as RosterStudent[];
    const notices = noticesRaw || [];
    const omrSubs = (omrSubsRaw || []) as OmrSubmissionRow[];

    // 1. Homework OMR missing list per class (based on latest pinned homework notice)
    const homeworkOmr: MissingHomeworkOmrItem[] = [];

    for (const cls of WK_CLASS_IDS) {
      const classNotices = notices.filter((n) =>
        matchesNoticeClass(n.target_class, n.title, cls)
      );
      const pinnedHw =
        classNotices.find((n) => n.is_pinned && /과제|숙제|안내/.test(n.title || "")) ||
        classNotices.find((n) => n.is_pinned) ||
        classNotices.find((n) => /과제|숙제/.test(n.title || ""));

      if (!pinnedHw) continue;

      const plan = parseNoticeToHomeworkPlan(pinnedHw, cls);
      const omrItems = plan.items.filter((it) => it.omrRequired && it.omrExamKey);
      if (omrItems.length === 0) continue;

      const classAllStudents = students.filter(
        (s) => normalizeClassName(s.class_name) === cls
      );
      const activeStudents: RosterStudent[] = [];
      let preEnrollmentCount = 0;
      for (const s of classAllStudents) {
        if (getStudentDateStatus(s, todayIso).status === "before_start") {
          preEnrollmentCount += 1;
        } else {
          activeStudents.push(s);
        }
      }

      for (const item of omrItems) {
        const examSet = item.omrExamKey ? getOmrExamSet(item.omrExamKey) : undefined;
        const missingStudents: Array<{ id: string; name: string; className: string }> = [];
        let submittedCount = 0;

        for (const stu of activeStudents) {
          const stuNameNorm = stu.name.trim();
          // Match student's submissions (same class preferred, fallback to name match)
          const stuSubs = omrSubs.filter(
            (sub) =>
              sub.student_name.trim() === stuNameNorm &&
              (normalizeClassName(sub.class_name) === cls ||
                !activeStudents.some(
                  (other) =>
                    other.id !== stu.id && other.name.trim() === stuNameNorm
                ))
          );
          const status = matchHomeworkOmrSubmission(item, stuSubs);
          if (status.submitted) {
            submittedCount += 1;
          } else {
            missingStudents.push({ id: stu.id, name: stu.name, className: cls });
          }
        }

        const adminParams = new URLSearchParams();
        if (item.omrExamKey) adminParams.set("exam", item.omrExamKey);
        if (item.omrScope) adminParams.set("day", item.omrScope);
        adminParams.set("class", cls);

        homeworkOmr.push({
          id: `${cls}-${item.omrExamKey}-${item.omrScope || "all"}`,
          className: cls,
          examKey: item.omrExamKey!,
          examTitle: examSet?.shortTitle || item.bookTitle,
          bookTitle: item.bookTitle,
          scopeLabel: item.omrScope || "전체",
          dueLabel: plan.dueLabel,
          noticeTitle: plan.noticeTitle,
          totalCount: activeStudents.length,
          submittedCount,
          missingCount: missingStudents.length,
          missingStudents,
          preEnrollmentCount,
          adminHref: `/admin/omr?${adminParams.toString()}`,
          studentOmrHref: item.omrHref || `/omr?exam=${item.omrExamKey}`,
        });
      }
    }

    // 2. Vocab QR missing list (sessions matching targetDate + recent active sessions)
    const allSessions = vocabSessionsRaw || [];
    const targetSessions = allSessions
      .filter((s) => s.test_date === targetDate || s.is_active)
      .slice(0, 6);

    const vocabQr: MissingVocabQrItem[] = [];
    if (targetSessions.length > 0) {
      const sessionIds = targetSessions.map((s) => s.id);
      const { data: vocabSubsRaw } = await db
        .from("vocab_check_submissions")
        .select("session_id, student_name, class_name")
        .in("session_id", sessionIds);

      const vocabSubs = vocabSubsRaw || [];

      for (const sess of targetSessions) {
        const sessClsNorm =
          sess.class_name && sess.class_name !== "전체"
            ? normalizeClassName(sess.class_name)
            : null;
        const targetClassSet = new Set<string>(
          sessClsNorm ? [sessClsNorm] : [...WK_CLASS_IDS]
        );
        const refDate =
          sess.test_date && /^\d{4}-\d{2}-\d{2}$/.test(sess.test_date)
            ? sess.test_date
            : targetDate;

        const sessAllStudents = students.filter((s) =>
          targetClassSet.has(normalizeClassName(s.class_name))
        );
        const activeStudents: RosterStudent[] = [];
        let preEnrollmentCount = 0;
        for (const s of sessAllStudents) {
          if (getStudentDateStatus(s, refDate).status === "before_start") {
            preEnrollmentCount += 1;
          } else {
            activeStudents.push(s);
          }
        }

        const sessSubs = vocabSubs.filter((sub) => sub.session_id === sess.id);
        const submittedNamesByClass = new Set(
          sessSubs.map(
            (sub) => `${normalizeClassName(sub.class_name)}::${sub.student_name.trim()}`
          )
        );
        const submittedNamesAny = new Set(
          sessSubs.map((sub) => sub.student_name.trim())
        );

        const missingStudents: Array<{ id: string; name: string; className: string }> = [];
        let submittedCount = 0;

        for (const stu of activeStudents) {
          const stuCls = normalizeClassName(stu.class_name);
          const stuName = stu.name.trim();
          const hasSameName =
            activeStudents.filter((o) => o.name.trim() === stuName).length > 1;
          const isSubmitted =
            submittedNamesByClass.has(`${stuCls}::${stuName}`) ||
            (!hasSameName && submittedNamesAny.has(stuName));

          if (isSubmitted) {
            submittedCount += 1;
          } else {
            missingStudents.push({ id: stu.id, name: stu.name, className: stuCls });
          }
        }

        vocabQr.push({
          sessionId: sess.id,
          title: sess.title,
          className: sessClsNorm || "전체",
          testDate: sess.test_date,
          isActive: Boolean(sess.is_active),
          totalQuestions: Number(sess.total_questions || 50),
          passScore: Number(sess.pass_score ?? 90),
          totalCount: activeStudents.length,
          submittedCount,
          missingCount: missingStudents.length,
          missingStudents,
          preEnrollmentCount,
          adminHref: `/admin/vocab-check?session=${encodeURIComponent(sess.id)}`,
          studentQrHref: `/vocab-check?session=${encodeURIComponent(sess.id)}`,
        });
      }
    }

    return NextResponse.json({
      date: targetDate,
      homeworkOmr,
      vocabQr,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "조회 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
