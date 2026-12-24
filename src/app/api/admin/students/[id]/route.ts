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

// PATCH /api/admin/students/[id] — 학번/코드, 반 수정
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = adminClient();
  const { id: studentId } = await params;
  const body = await req.json();

  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = String(body.name).trim();
  if (body.student_code !== undefined) updates.student_code = String(body.student_code).trim();
  if (body.class_name !== undefined) updates.class_name = String(body.class_name).trim();
  if (body.student_phone !== undefined) updates.student_phone = String(body.student_phone).trim() || null;
  if (body.parent_phone !== undefined) updates.parent_phone = String(body.parent_phone).trim() || null;
  if (body.tuition !== undefined) updates.tuition = Number(body.tuition) || 320000;
  if (body.memo !== undefined) updates.memo = String(body.memo).trim() || null;
  if (body.onboarding !== undefined) {
    if (body.onboarding && typeof body.onboarding === "object") {
      const { data: existing } = await db
        .from("students")
        .select("onboarding")
        .eq("id", studentId)
        .maybeSingle();
      const prevOb =
        existing?.onboarding && typeof existing.onboarding === "object"
          ? (existing.onboarding as Record<string, unknown>)
          : {};
      updates.onboarding = { ...prevOb, ...body.onboarding };
    } else {
      updates.onboarding = body.onboarding;
    }
  }

  if (Object.keys(updates).length === 0)
    return NextResponse.json({ error: "수정할 항목이 없습니다." }, { status: 400 });

  const { error } = await db.from("students").update(updates).eq("id", studentId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

// DELETE /api/admin/students/[id] — 학생 및 연관 데이터 전체 삭제
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = adminClient();
  const { id: studentId } = await params;

  // 1. 해당 학생의 제출 ID 목록 조회
  const { data: submissions } = await db
    .from("submissions")
    .select("id")
    .eq("student_id", studentId);

  const submissionIds = (submissions || []).map((s: { id: string }) => s.id);

  // 2. submission_answers 삭제
  if (submissionIds.length > 0) {
    await db.from("submission_answers").delete().in("submission_id", submissionIds);
    await db.from("question_bookmarks").delete().in("submission_id", submissionIds);
  }

  // 3. submissions 삭제
  await db.from("submissions").delete().eq("student_id", studentId);

  // 4. 학생 삭제
  const { error } = await db.from("students").delete().eq("id", studentId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
