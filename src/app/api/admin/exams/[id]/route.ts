import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return req.cookies.get("admin_auth")?.value === "1" ||
    req.cookies.get("student_id")?.value === "__admin__";
}

// DELETE /api/admin/exams/[id] — 시험 및 연관 데이터 전체 삭제
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = adminClient();
  const { id: examId } = await params;

  // 1. 해당 시험의 문제 ID 목록 조회
  const { data: questions } = await db
    .from("questions")
    .select("id")
    .eq("exam_id", examId);

  const questionIds = (questions || []).map((q: { id: string }) => q.id);

  // 2. 제출 ID 목록 조회
  const { data: submissions } = await db
    .from("submissions")
    .select("id")
    .eq("exam_id", examId);

  const submissionIds = (submissions || []).map((s: { id: string }) => s.id);

  // 3. submission_answers 삭제
  if (submissionIds.length > 0) {
    await db.from("submission_answers").delete().in("submission_id", submissionIds);
  }

  // 4. question_bookmarks 삭제
  if (questionIds.length > 0) {
    await db.from("question_bookmarks").delete().in("question_id", questionIds);
  }

  // 5. submissions 삭제
  await db.from("submissions").delete().eq("exam_id", examId);

  // 6. vocabulary_items 삭제
  if (questionIds.length > 0) {
    await db.from("vocabulary_items").delete().in("question_id", questionIds);
  }

  // 7. questions 삭제
  await db.from("questions").delete().eq("exam_id", examId);

  // 8. 시험 삭제
  const { error } = await db.from("exams").delete().eq("id", examId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
