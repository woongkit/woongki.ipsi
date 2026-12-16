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

// PATCH /api/admin/questions/[questionId] — extra_answers 추가 or is_voided 토글
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ questionId: string }> }
) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { questionId } = await params;
  const body = await req.json();
  const { extra_answer, remove_extra_answer, is_voided, category } = body;

  const db = adminClient();

  // Handle category update
  if (typeof category !== "undefined") {
    const { error } = await db.from("questions").update({ category: category || null }).eq("id", questionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // Handle remove_extra_answer
  if (typeof remove_extra_answer === "string") {
    const { data: q } = await db
      .from("questions")
      .select("extra_answers, correct_answer, exam_id")
      .eq("id", questionId)
      .single();
    if (!q) return NextResponse.json({ error: "문제를 찾을 수 없습니다." }, { status: 404 });

    const removed = remove_extra_answer.trim().toLowerCase();
    const newExtras = (q.extra_answers || []).filter((e: string) => e.toLowerCase() !== removed);

    const { error } = await db.from("questions").update({ extra_answers: newExtras }).eq("id", questionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // 해당 복수정답으로만 맞은 학생들 다시 오답 처리
    const correct = (q.correct_answer || "").trim().toLowerCase();
    const { data: answers } = await db
      .from("submission_answers")
      .select("id, student_answer")
      .eq("question_id", questionId)
      .eq("is_correct", true);

    for (const ans of answers || []) {
      const student = (ans.student_answer || "").trim().toLowerCase();
      const stillCorrect =
        student === correct ||
        newExtras.some((e: string) => e.toLowerCase() === student);
      if (!stillCorrect) {
        await db.from("submission_answers").update({ is_correct: false }).eq("id", ans.id);
      }
    }

    // 점수 재계산
    const { data: submissions } = await db
      .from("submissions")
      .select("id, essay_score, total_points")
      .eq("exam_id", q.exam_id);
    let updatedCount = 0;
    for (const sub of submissions || []) {
      const { data: correctAnswers } = await db
        .from("submission_answers")
        .select("questions(points)")
        .eq("submission_id", sub.id)
        .eq("is_correct", true);
      const autoScore = (correctAnswers || []).reduce((sum: number, a: any) => sum + (a.questions?.points || 0), 0);
      const newScore = autoScore + (sub.essay_score || 0);
      const totalPoints = sub.total_points || 1;
      const newPercentage = Math.round((newScore / totalPoints) * 100 * 10) / 10;
      await db.from("submissions").update({ score: newScore, percentage: newPercentage }).eq("id", sub.id);
      updatedCount++;
    }

    return NextResponse.json({ ok: true, updatedSubmissions: updatedCount });
  }

  // Handle is_voided toggle
  if (typeof is_voided === "boolean") {
    const { error } = await db.from("questions").update({ is_voided }).eq("id", questionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    if (is_voided) {
      // 기존 제출 답안 모두 정답 처리
      await db.from("submission_answers").update({ is_correct: true }).eq("question_id", questionId);

      // 점수 재계산
      const { data: question } = await db.from("questions").select("exam_id").eq("id", questionId).single();
      if (question) {
        const { data: submissions } = await db.from("submissions").select("id, essay_score, total_points").eq("exam_id", question.exam_id);
        for (const sub of submissions || []) {
          const { data: correctAnswers } = await db.from("submission_answers").select("questions(points)").eq("submission_id", sub.id).eq("is_correct", true);
          const autoScore = (correctAnswers || []).reduce((sum: number, a: any) => sum + (a.questions?.points || 0), 0);
          const newScore = autoScore + (sub.essay_score || 0);
          const totalPoints = sub.total_points || 1;
          const newPercentage = Math.round((newScore / totalPoints) * 100 * 10) / 10;
          await db.from("submissions").update({ score: newScore, percentage: newPercentage }).eq("id", sub.id);
        }
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (!extra_answer?.trim()) return NextResponse.json({ error: "추가 정답을 입력해주세요." }, { status: 400 });

  const { data: q, error: qErr } = await db
    .from("questions")
    .select("extra_answers")
    .eq("id", questionId)
    .single();
  if (qErr) return NextResponse.json({ error: qErr.message }, { status: 500 });

  const existing: string[] = q?.extra_answers || [];
  const trimmed = extra_answer.trim();
  if (!existing.map((e: string) => e.toLowerCase()).includes(trimmed.toLowerCase())) {
    const { error } = await db
      .from("questions")
      .update({ extra_answers: [...existing, trimmed] })
      .eq("id", questionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

// PUT /api/admin/questions/[questionId]
// question 업데이트 + 정답이 바뀐 경우 자동 재채점
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ questionId: string }> }
) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { questionId } = await params;
  const body = await req.json();
  const { updateData, originalAnswer } = body;

  if (!updateData) {
    return NextResponse.json({ error: "updateData is required" }, { status: 400 });
  }

  const db = adminClient();

  // 1. question 업데이트 (service role key 사용)
  const { error: updateError } = await db
    .from("questions")
    .update(updateData)
    .eq("id", questionId);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  // 2. 정답 또는 배점이 바뀐 경우 재채점
  const newAnswer = (updateData.correct_answer || "").trim();
  const oldAnswer = (originalAnswer || "").trim();
  const answerChanged = newAnswer !== oldAnswer;
  const pointsChanged = updateData.points !== undefined;

  if (!answerChanged && !pointsChanged) {
    return NextResponse.json({ ok: true, regraded: false });
  }

  // 업데이트된 question 정보 조회
  const { data: question } = await db
    .from("questions")
    .select("id, exam_id, points, correct_answer, question_type")
    .eq("id", questionId)
    .single();

  if (!question) {
    return NextResponse.json({ error: "문제를 찾을 수 없습니다." }, { status: 404 });
  }

  // 정답이 바뀐 경우만 is_correct 재채점
  if (answerChanged) {
    const { data: answers } = await db
      .from("submission_answers")
      .select("id, student_answer")
      .eq("question_id", questionId);

    for (const answer of answers || []) {
      let isCorrect = false;
      const student = (answer.student_answer || "").trim();
      const correct = (question.correct_answer || "").trim();
      if (question.question_type === "multiple_choice") {
        isCorrect = student === correct;
      } else if (question.question_type === "short_answer") {
        isCorrect = student.toLowerCase() === correct.toLowerCase();
      }
      await db.from("submission_answers").update({ is_correct: isCorrect }).eq("id", answer.id);
    }
  }

  // 이 시험 전체 배점 합계 재계산
  const { data: allQuestions } = await db
    .from("questions")
    .select("points")
    .eq("exam_id", question.exam_id);
  const newTotalPoints = (allQuestions || []).reduce((sum: number, q: any) => sum + (q.points || 0), 0);

  // 이 시험의 모든 submission 점수 재계산
  const { data: submissions } = await db
    .from("submissions")
    .select("id, essay_score")
    .eq("exam_id", question.exam_id);

  let updatedCount = 0;
  for (const sub of submissions || []) {
    const { data: correctAnswers } = await db
      .from("submission_answers")
      .select("questions(points)")
      .eq("submission_id", sub.id)
      .eq("is_correct", true);

    const autoScore = (correctAnswers || []).reduce((sum: number, a: any) => {
      return sum + (a.questions?.points || 0);
    }, 0);

    const newScore = autoScore + (sub.essay_score || 0);
    const newPercentage = newTotalPoints > 0
      ? Math.round((newScore / newTotalPoints) * 100 * 10) / 10
      : 0;

    await db
      .from("submissions")
      .update({ score: newScore, total_points: newTotalPoints, percentage: newPercentage })
      .eq("id", sub.id);

    updatedCount++;
  }

  return NextResponse.json({ ok: true, regraded: true, updatedSubmissions: updatedCount });
}
