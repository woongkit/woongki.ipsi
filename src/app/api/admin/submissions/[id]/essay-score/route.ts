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

// PATCH /api/admin/submissions/[id]/essay-score
// Body: { essay_score: number }
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: submissionId } = await params;
  const { essay_score } = await req.json();

  if (typeof essay_score !== "number" || essay_score < 0) {
    return NextResponse.json({ error: "유효하지 않은 점수입니다." }, { status: 400 });
  }

  const db = adminClient();

  // 현재 submission 조회
  const { data: submission, error: subErr } = await db
    .from("submissions")
    .select("total_points")
    .eq("id", submissionId)
    .single();

  if (subErr || !submission) {
    return NextResponse.json({ error: "제출 내역을 찾을 수 없습니다." }, { status: 404 });
  }

  // 객관식/단어 자동 채점 점수 계산 (submission_answers에서 is_correct=true인 것만)
  const { data: correctAnswers } = await db
    .from("submission_answers")
    .select("questions(points)")
    .eq("submission_id", submissionId)
    .eq("is_correct", true);

  const autoScore = (correctAnswers || []).reduce((sum: number, a: any) => {
    return sum + (a.questions?.points || 0);
  }, 0);

  const newScore = autoScore + essay_score;
  const totalPoints = submission.total_points || 1;
  const newPercentage = Math.round((newScore / totalPoints) * 100 * 10) / 10;

  const { error: updateErr } = await db
    .from("submissions")
    .update({
      essay_score,
      score: newScore,
      percentage: newPercentage,
    })
    .eq("id", submissionId);

  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 });

  return NextResponse.json({ ok: true, score: newScore, percentage: newPercentage });
}
