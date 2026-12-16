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

// GET /api/admin/vocab-tests/[id]/wrongs?studentId=xxx
// 해당 시험에서 특정 학생의 오답 wordId 목록 반환
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const { id: testId } = await params;
  const studentId = req.nextUrl.searchParams.get("studentId");
  if (!studentId) return NextResponse.json({ error: "studentId required" }, { status: 400 });

  const { data, error } = await db
    .from("student_vocab_wrongs")
    .select("vocab_word_id")
    .eq("vocab_test_id", testId)
    .eq("student_id", studentId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json((data || []).map((r: any) => r.vocab_word_id));
}

// POST /api/admin/vocab-tests/[id]/wrongs
// body: { studentId, wordIds: string[] }
// 해당 학생의 오답을 wordIds로 완전히 덮어씀
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const { id: testId } = await params;
  const { studentId, wordIds } = await req.json();
  if (!studentId) return NextResponse.json({ error: "studentId required" }, { status: 400 });

  // 기존 오답 삭제
  await db.from("student_vocab_wrongs")
    .delete()
    .eq("vocab_test_id", testId)
    .eq("student_id", studentId);

  // 새 오답 삽입
  if (wordIds && wordIds.length > 0) {
    const rows = wordIds.map((wid: string) => ({
      student_id: studentId,
      vocab_word_id: wid,
      vocab_test_id: testId,
    }));
    const { error } = await db.from("student_vocab_wrongs").insert(rows);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
