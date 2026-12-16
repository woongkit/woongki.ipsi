import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return req.cookies.get("admin_auth")?.value === "1";
}

// POST /api/admin/backfill-extra-answers
// is_correct=true이지만 correct_answer와 다른 답변을 찾아 extra_answers에 저장
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = adminClient();

  // 1. multiple_choice / short_answer 문제 전체 조회
  const { data: questions, error: qErr } = await db
    .from("questions")
    .select("id, correct_answer, question_type, extra_answers")
    .in("question_type", ["multiple_choice", "short_answer"])
    .not("correct_answer", "is", null);

  if (qErr) return NextResponse.json({ error: qErr.message }, { status: 500 });

  const results: { questionId: string; detected: string[] }[] = [];

  for (const q of questions || []) {
    const { data: answers } = await db
      .from("submission_answers")
      .select("student_answer")
      .eq("question_id", q.id)
      .eq("is_correct", true);

    const correctLower = (q.correct_answer || "").trim().toLowerCase();
    const existing: string[] = q.extra_answers || [];
    const existingLower = existing.map((e: string) => e.toLowerCase());

    // 정답과 다른 is_correct=true 답변 수집 (중복 제거)
    const detected = [
      ...new Set(
        (answers || [])
          .map((a) => (a.student_answer || "").trim())
          .filter((s) => s && s.toLowerCase() !== correctLower && s.toLowerCase() !== "")
      ),
    ];

    // 아직 extra_answers에 없는 것만 추가
    const toAdd = detected.filter((d) => !existingLower.includes(d.toLowerCase()));

    if (toAdd.length > 0) {
      const updated = [...existing, ...toAdd];
      await db.from("questions").update({ extra_answers: updated }).eq("id", q.id);
      results.push({ questionId: q.id, detected: toAdd });
    }
  }

  return NextResponse.json({ ok: true, updated: results.length, details: results });
}
