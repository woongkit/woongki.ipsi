import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  getOmrExamSet,
  gradeOmrSubmission,
  OMR_CLASS_OPTIONS,
  type OmrClassId,
} from "@/lib/omr-sets";

const VALID_CLASSES = new Set<string>(OMR_CLASS_OPTIONS);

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

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  try {
    const examKey = request.nextUrl.searchParams.get("examKey");
    const db = getAdminDb();

    let query = db
      .from("omr_submissions")
      .select("*")
      .order("submitted_at", { ascending: false })
      .limit(500);

    if (examKey) {
      query = query.eq("exam_key", examKey);
    }

    const [{ data, error }, { data: students }] = await Promise.all([
      query,
      db
        .from("students")
        .select("id, name, class_name, onboarding, memo")
        .order("class_name", { ascending: true })
        .order("name", { ascending: true }),
    ]);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      submissions: data || [],
      students: students || [],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "조회 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }

    const examKey = typeof body.examKey === "string" ? body.examKey.trim() : "";
    const className = typeof body.className === "string" ? body.className.trim() : "";
    const studentName = typeof body.studentName === "string" ? body.studentName.trim() : "";
    const scopeDays = Array.isArray(body.scopeDays)
      ? body.scopeDays.filter((d: unknown): d is string => typeof d === "string")
      : undefined;
    const answers =
      body.answers && typeof body.answers === "object"
        ? (body.answers as Record<string, number | string>)
        : {};

    const examSet = getOmrExamSet(examKey);
    if (!examSet) {
      return NextResponse.json({ error: "유효하지 않은 시험 세트입니다." }, { status: 400 });
    }
    if (!VALID_CLASSES.has(className as OmrClassId)) {
      return NextResponse.json({ error: "수강 반을 선택해 주세요." }, { status: 400 });
    }
    if (!studentName) {
      return NextResponse.json({ error: "이름을 입력해 주세요." }, { status: 400 });
    }

    const graded = gradeOmrSubmission(examSet, answers, scopeDays);

    const db = getAdminDb();
    const { data, error } = await db
      .from("omr_submissions")
      .insert([
        {
          exam_key: examSet.key,
          exam_title: examSet.title,
          scope_label: graded.scopeLabel,
          class_name: className,
          student_name: studentName.slice(0, 40),
          answers: graded.normalizedAnswers,
          question_results: graded.questionResults,
          total_questions: graded.totalQuestions,
          answered_count: graded.answeredCount,
          correct_count: graded.correctCount,
          wrong_count: graded.wrongCount,
          score: graded.score,
          max_score: graded.maxScore,
          percentage: graded.percentage,
          wrong_numbers: graded.wrongNumbers,
        },
      ])
      .select("id, submitted_at")
      .single();

    if (error) {
      return NextResponse.json(
        { error: `저장 중 오류가 발생했습니다: ${error.message}` },
        { status: 500 }
      );
    }

    const rationaleByNum = new Map(
      examSet.questions.map((q) => [q.num, q.rationale || ""])
    );
    const detailedResults = graded.questionResults.map((r) => ({
      ...r,
      rationale: rationaleByNum.get(r.num) || "",
    }));

    return NextResponse.json({
      ok: true,
      id: data.id,
      submittedAt: data.submitted_at,
      examTitle: examSet.title,
      scopeLabel: graded.scopeLabel,
      totalQuestions: graded.totalQuestions,
      answeredCount: graded.answeredCount,
      correctCount: graded.correctCount,
      wrongCount: graded.wrongCount,
      score: graded.score,
      maxScore: graded.maxScore,
      percentage: graded.percentage,
      wrongNumbers: graded.wrongNumbers,
      questionResults: detailedResults,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "제출 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "삭제할 ID가 필요합니다." }, { status: 400 });
  }

  const db = getAdminDb();
  const { error } = await db.from("omr_submissions").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
