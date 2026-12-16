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

// GET /api/admin/vocab-tests — 목록 조회
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const { data, error } = await db
    .from("vocab_tests")
    .select("*, vocab_words(count)")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

// POST /api/admin/vocab-tests — 새 단어시험 생성
// body: { title, test_date, words: [{ word, meaning }] }
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const body = await req.json();
  const { title, test_date, words } = body;

  if (!title?.trim()) return NextResponse.json({ error: "제목을 입력해주세요." }, { status: 400 });
  if (!words || words.length === 0) return NextResponse.json({ error: "단어가 없습니다." }, { status: 400 });

  const { data: test, error: testError } = await db
    .from("vocab_tests")
    .insert({ title: title.trim(), test_date: test_date || null })
    .select()
    .single();

  if (testError) return NextResponse.json({ error: testError.message }, { status: 500 });

  const wordRows = words.map((w: { word: string; meaning: string }) => ({
    vocab_test_id: test.id,
    word: w.word.trim(),
    meaning: w.meaning.trim(),
  }));

  const { error: wordError } = await db.from("vocab_words").insert(wordRows);
  if (wordError) return NextResponse.json({ error: wordError.message }, { status: 500 });

  return NextResponse.json({ ok: true, id: test.id });
}
