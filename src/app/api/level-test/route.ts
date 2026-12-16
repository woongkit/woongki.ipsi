import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { gradeLevelTestMcq, type LevelTestGrade } from "@/lib/level-test";

const VALID_GRADES = new Set<LevelTestGrade>(["고1", "고2", "고3"]);

async function isAdminAuthenticated() {
  const cookieStore = await cookies();
  const adminAuth = cookieStore.get("admin_auth")?.value;
  const studentId = cookieStore.get("student_id")?.value;
  return Boolean(adminAuth || studentId === "__admin__");
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("level_test_submissions")
      .select("*")
      .order("submitted_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ submissions: data || [] });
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

    const school = typeof body.school === "string" ? body.school.trim() : "";
    const grade = typeof body.grade === "string" ? (body.grade.trim() as LevelTestGrade) : ("" as LevelTestGrade);
    const studentName = typeof body.studentName === "string" ? body.studentName.trim() : "";
    const answers =
      body.answers && typeof body.answers === "object"
        ? (body.answers as Record<string, number | string>)
        : {};

    if (!school) {
      return NextResponse.json({ error: "학교를 입력해 주세요." }, { status: 400 });
    }
    if (!VALID_GRADES.has(grade)) {
      return NextResponse.json({ error: "학년(고1·고2·고3)을 선택해 주세요." }, { status: 400 });
    }
    if (!studentName) {
      return NextResponse.json({ error: "이름을 입력해 주세요." }, { status: 400 });
    }

    const graded = gradeLevelTestMcq(answers);
    const answeredCount = Object.keys(graded.normalizedAnswers).length;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("level_test_submissions")
      .insert([
        {
          school: school.slice(0, 60),
          grade,
          student_name: studentName.slice(0, 40),
          answers: graded.normalizedAnswers,
          question_results: graded.questionResults,
          vocab_score: graded.vocabScore,
          grammar_mcq_score: graded.grammarMcqScore,
          reading_score: graded.readingScore,
          mcq_score: graded.mcqScore,
          grammar_written_score: 0,
          syntax_written_score: 0,
          written_graded: false,
          total_score: graded.mcqScore,
          memo: "",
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

    return NextResponse.json({
      ok: true,
      id: data.id,
      submittedAt: data.submitted_at,
      answeredCount,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "제출 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json({ error: "제출 ID가 필요합니다." }, { status: 400 });
    }

    const grammarWritten = Math.min(5, Math.max(0, Number(body.grammar_written_score ?? 0)));
    const syntaxWritten = Math.min(25, Math.max(0, Number(body.syntax_written_score ?? 0)));
    const memo = typeof body.memo === "string" ? body.memo.slice(0, 500) : "";

    if (Number.isNaN(grammarWritten) || Number.isNaN(syntaxWritten)) {
      return NextResponse.json({ error: "서술형 점수가 올바르지 않습니다." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: current, error: fetchError } = await supabase
      .from("level_test_submissions")
      .select("mcq_score")
      .eq("id", id)
      .single();

    if (fetchError || !current) {
      return NextResponse.json({ error: "제출 기록을 찾을 수 없습니다." }, { status: 404 });
    }

    const mcqScore = Number(current.mcq_score) || 0;
    const totalScore = Number((mcqScore + grammarWritten + syntaxWritten).toFixed(2));

    const { data: updated, error: updateError } = await supabase
      .from("level_test_submissions")
      .update({
        grammar_written_score: grammarWritten,
        syntax_written_score: syntaxWritten,
        written_graded: true,
        total_score: totalScore,
        memo,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, submission: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "수정 중 오류가 발생했습니다.";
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

  const supabase = await createClient();
  const { error } = await supabase
    .from("level_test_submissions")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
