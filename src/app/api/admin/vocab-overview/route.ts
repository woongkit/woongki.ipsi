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

// GET /api/admin/vocab-overview
// 단어시험별 학생 오답 개수 집계
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();

  const [{ data: tests }, { data: words }, { data: wrongs }, { data: students }] = await Promise.all([
    db.from("vocab_tests").select("id, title, test_date").order("test_date", { ascending: false }),
    db.from("vocab_words").select("id, vocab_test_id"),
    db.from("student_vocab_wrongs").select("vocab_test_id, student_id, vocab_word_id"),
    db.from("students").select("id, name, class_name").order("class_name").order("name"),
  ]);

  // testId → total word count
  const wordCountByTest: Record<string, number> = {};
  (words || []).forEach((w: any) => {
    wordCountByTest[w.vocab_test_id] = (wordCountByTest[w.vocab_test_id] || 0) + 1;
  });

  // testId → studentId → wrong count
  const wrongsByTestStudent: Record<string, Record<string, number>> = {};
  (wrongs || []).forEach((w: any) => {
    if (!wrongsByTestStudent[w.vocab_test_id]) wrongsByTestStudent[w.vocab_test_id] = {};
    wrongsByTestStudent[w.vocab_test_id][w.student_id] = (wrongsByTestStudent[w.vocab_test_id][w.student_id] || 0) + 1;
  });

  const result = (tests || []).map((test: any) => ({
    id: test.id,
    title: test.title,
    test_date: test.test_date,
    total_words: wordCountByTest[test.id] || 0,
    student_wrongs: (students || []).map((s: any) => ({
      student_id: s.id,
      name: s.name,
      class_name: s.class_name,
      wrong_count: wrongsByTestStudent[test.id]?.[s.id] || 0,
    })),
  }));

  return NextResponse.json({ tests: result, students: students || [] });
}
