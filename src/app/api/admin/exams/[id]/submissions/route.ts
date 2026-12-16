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

// DELETE /api/admin/exams/[id]/submissions — 특정 시험의 학생 제출 답안 전체 삭제
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: examId } = await params;
  const db = adminClient();

  // 1. 해당 시험의 모든 submission ID 조회
  const { data: subs, error: fetchError } = await db
    .from("submissions")
    .select("id")
    .eq("exam_id", examId);

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const submissionIds = (subs || []).map((s: { id: string }) => s.id);

  if (submissionIds.length > 0) {
    // 2. submission_answers 삭제
    const { error: ansError } = await db
      .from("submission_answers")
      .delete()
      .in("submission_id", submissionIds);

    if (ansError) {
      return NextResponse.json({ error: ansError.message }, { status: 500 });
    }

    // 3. question_bookmarks 삭제
    const { error: bmError } = await db
      .from("question_bookmarks")
      .delete()
      .in("submission_id", submissionIds);

    if (bmError) {
      return NextResponse.json({ error: bmError.message }, { status: 500 });
    }

    // 4. submissions 삭제
    const { error: subDelError } = await db
      .from("submissions")
      .delete()
      .eq("exam_id", examId);

    if (subDelError) {
      return NextResponse.json({ error: subDelError.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, deletedCount: submissionIds.length });
}
