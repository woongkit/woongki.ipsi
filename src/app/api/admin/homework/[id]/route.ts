import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}
function isAdmin(req: NextRequest) {
  return req.cookies.get("admin_auth")?.value === "1" || req.cookies.get("student_id")?.value === "__admin__";
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const { id } = await params;
  const body = await req.json();
  const { title, sort_order, is_active } = body;

  if (sort_order !== undefined) {
    const { error } = await db.from("exams").update({ sort_order }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (is_active !== undefined) {
    const { error } = await db.from("exams").update({ is_active }).eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (!title || !title.trim()) return NextResponse.json({ error: "제목을 입력해주세요" }, { status: 400 });
  const { error } = await db.from("exams").update({ title: title.trim() }).eq("id", id).eq("type", "homework");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const { id } = await params;

  const { data: questions } = await db.from("questions").select("id").eq("exam_id", id);
  const questionIds = (questions || []).map((q: any) => q.id);
  const { data: submissions } = await db.from("submissions").select("id").eq("exam_id", id);
  const submissionIds = (submissions || []).map((s: any) => s.id);

  if (submissionIds.length > 0) {
    await db.from("submission_answers").delete().in("submission_id", submissionIds);
  }
  if (questionIds.length > 0) {
    await db.from("question_bookmarks").delete().in("question_id", questionIds);
    await db.from("vocabulary_items").delete().in("question_id", questionIds);
  }
  await db.from("submissions").delete().eq("exam_id", id);
  await db.from("questions").delete().eq("exam_id", id);
  const { error } = await db.from("exams").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
