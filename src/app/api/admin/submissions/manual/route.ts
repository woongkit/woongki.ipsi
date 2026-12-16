import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return (
    req.cookies.get("admin_auth")?.value === "1" ||
    req.cookies.get("student_id")?.value === "__admin__"
  );
}

// POST /api/admin/submissions/manual
// Body: { exam_id, student_id, answers: { [question_id]: student_answer } }
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { exam_id, student_id, answers } = await req.json();
  if (!exam_id || !student_id || !answers) {
    return NextResponse.json({ error: "필수 값이 누락되었습니다." }, { status: 400 });
  }

  const db = adminClient();

  // 학생 정보 조회
  const { data: student } = await db
    .from("students")
    .select("id, name")
    .eq("id", student_id)
    .single();

  if (!student) return NextResponse.json({ error: "학생을 찾을 수 없습니다." }, { status: 404 });

  // 시험 문제 조회
  const { data: questions } = await db
    .from("questions")
    .select("id, question_number, question_type, correct_answer, points")
    .eq("exam_id", exam_id);

  if (!questions || questions.length === 0) {
    return NextResponse.json({ error: "문제가 없습니다." }, { status: 404 });
  }

  const totalPoints = questions.reduce((sum, q) => sum + (q.points || 0), 0);

  // 정답 채점
  const answerRows: { question_id: string; student_answer: string; is_correct: boolean }[] = [];
  let autoScore = 0;

  for (const q of questions) {
    const studentAnswer = (answers[q.id] ?? "").trim();
    let isCorrect = false;

    if (q.question_type === "multiple_choice") {
      isCorrect = studentAnswer === q.correct_answer.trim();
    } else if (q.question_type === "short_answer") {
      isCorrect = studentAnswer.toLowerCase() === q.correct_answer.trim().toLowerCase();
    }
    // vocabulary는 is_correct = false (주관식으로 처리)

    if (isCorrect) autoScore += q.points || 0;

    answerRows.push({ question_id: q.id, student_answer: studentAnswer, is_correct: isCorrect });
  }

  const score = autoScore;
  const percentage = Math.round((score / totalPoints) * 100 * 10) / 10;

  // 기존 submission 확인
  const { data: existing } = await db
    .from("submissions")
    .select("id, essay_score")
    .eq("exam_id", exam_id)
    .eq("student_id", student_id)
    .single();

  let submissionId: string;

  if (existing) {
    // 기존 submission 업데이트 (essay_score 유지)
    const essayScore = existing.essay_score || 0;
    const finalScore = score + essayScore;
    const finalPercentage = Math.round((finalScore / totalPoints) * 100 * 10) / 10;

    await db
      .from("submissions")
      .update({ score: finalScore, percentage: finalPercentage, total_points: totalPoints })
      .eq("id", existing.id);

    submissionId = existing.id;
  } else {
    // 새 submission 생성
    const { data: newSub, error } = await db
      .from("submissions")
      .insert({
        exam_id,
        student_id,
        student_name: student.name,
        score,
        total_points: totalPoints,
        percentage,
        essay_score: 0,
      })
      .select("id")
      .single();

    if (error || !newSub) return NextResponse.json({ error: error?.message || "저장 실패" }, { status: 500 });
    submissionId = newSub.id;
  }

  // 기존 답안 삭제 후 새로 삽입
  await db.from("submission_answers").delete().eq("submission_id", submissionId);

  const { error: insertError } = await db.from("submission_answers").insert(
    answerRows.map((a) => ({ ...a, submission_id: submissionId }))
  );

  if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });

  return NextResponse.json({ ok: true, submission_id: submissionId });
}
