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

// POST /api/admin/questions/[questionId]/grade-override
// Body: { type: 'all_correct' | 'additional_answer', extra_answer?: string }
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ questionId: string }> }
) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { questionId } = await params;
  const { type, extra_answer } = await req.json();

  if (!["all_correct", "additional_answer", "regrade"].includes(type)) {
    return NextResponse.json({ error: "잘못된 type" }, { status: 400 });
  }
  if (type === "additional_answer" && !extra_answer?.trim()) {
    return NextResponse.json({ error: "추가 정답을 입력해주세요." }, { status: 400 });
  }

  const db = adminClient();

  // 1. 해당 문제 정보 조회
  const { data: question, error: qErr } = await db
    .from("questions")
    .select("id, exam_id, points, correct_answer, question_type")
    .eq("id", questionId)
    .single();

  if (qErr || !question) {
    return NextResponse.json({ error: "문제를 찾을 수 없습니다." }, { status: 404 });
  }

  // 2. submission_answers 업데이트
  if (type === "regrade") {
    // 수정된 정답 기준으로 is_correct 재계산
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
  } else if (type === "all_correct") {
    // 이 문제에 답한 모든 학생 → is_correct = true
    const { error } = await db
      .from("submission_answers")
      .update({ is_correct: true })
      .eq("question_id", questionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else {
    // 추가 정답과 일치하는 답변 → is_correct = true (대소문자 무시)
    const { data: answers, error: aErr } = await db
      .from("submission_answers")
      .select("id, student_answer")
      .eq("question_id", questionId)
      .eq("is_correct", false);

    if (aErr) return NextResponse.json({ error: aErr.message }, { status: 500 });

    const matchingIds = (answers || [])
      .filter((a) => a.student_answer?.trim().toLowerCase() === extra_answer.trim().toLowerCase())
      .map((a) => a.id);

    if (matchingIds.length > 0) {
      const { error } = await db
        .from("submission_answers")
        .update({ is_correct: true })
        .in("id", matchingIds);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // extra_answers 배열에 저장 (중복 제외)
    const { data: qData } = await db
      .from("questions")
      .select("extra_answers")
      .eq("id", questionId)
      .single();
    const existing: string[] = qData?.extra_answers || [];
    const trimmed = extra_answer.trim();
    if (!existing.map((e: string) => e.toLowerCase()).includes(trimmed.toLowerCase())) {
      const { error: updateErr } = await db
        .from("questions")
        .update({ extra_answers: [...existing, trimmed] })
        .eq("id", questionId);
      if (updateErr) {
        console.error("[grade-override] extra_answers 저장 실패:", updateErr);
        return NextResponse.json({ error: "복수 정답 저장 실패: " + updateErr.message }, { status: 500 });
      }
    }
  }

  // 3. 이 시험의 모든 submission 점수 재계산
  const { data: submissions, error: sErr } = await db
    .from("submissions")
    .select("id, total_points, essay_score")
    .eq("exam_id", question.exam_id);

  if (sErr) return NextResponse.json({ error: sErr.message }, { status: 500 });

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
    const totalPoints = sub.total_points || 1;
    const newPercentage = Math.round((newScore / totalPoints) * 100 * 10) / 10;

    await db
      .from("submissions")
      .update({ score: newScore, percentage: newPercentage })
      .eq("id", sub.id);

    updatedCount++;
  }

  return NextResponse.json({ ok: true, updatedSubmissions: updatedCount });
}
