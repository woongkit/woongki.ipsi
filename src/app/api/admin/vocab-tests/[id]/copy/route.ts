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

// POST /api/admin/vocab-tests/[id]/copy
// Body: { title: string, test_date?: string }
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const { title, test_date } = await req.json();

  if (!title?.trim()) {
    return NextResponse.json({ error: "제목을 입력해주세요." }, { status: 400 });
  }

  const db = adminClient();

  // 원본 단어 목록 가져오기
  const { data: words, error: wErr } = await db
    .from("vocab_words")
    .select("word, meaning")
    .eq("vocab_test_id", id)
    .order("word");

  if (wErr) return NextResponse.json({ error: wErr.message }, { status: 500 });

  // 새 단어시험 생성
  const { data: newTest, error: tErr } = await db
    .from("vocab_tests")
    .insert({ title: title.trim(), test_date: test_date || null })
    .select()
    .single();

  if (tErr || !newTest) return NextResponse.json({ error: tErr?.message }, { status: 500 });

  // 단어 복사
  if (words && words.length > 0) {
    const { error: insertErr } = await db.from("vocab_words").insert(
      words.map((w) => ({ vocab_test_id: newTest.id, word: w.word, meaning: w.meaning }))
    );
    if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: newTest.id, wordCount: words?.length ?? 0 });
}
