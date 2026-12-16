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

// POST /api/admin/vocab-tests/[id] — 단어 추가 (단일 또는 일괄)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json();
  const db = adminClient();

  // 1. 단일 단어 추가 ({ word, meaning })
  if (body.word !== undefined && body.meaning !== undefined) {
    const { word, meaning } = body;
    if (!word?.trim() || !meaning?.trim()) {
      return NextResponse.json({ error: "단어와 뜻을 모두 입력해주세요." }, { status: 400 });
    }
    const { data, error } = await db
      .from("vocab_words")
      .insert({ vocab_test_id: id, word: word.trim(), meaning: meaning.trim() })
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, word: data });
  }

  // 2. 다중 단어 일괄 추가 (엑셀 업로드 등: { words: [{ word, meaning }], overwriteDuplicates?: boolean })
  if (Array.isArray(body.words)) {
    const rawWords: { word: string; meaning: string }[] = body.words;
    if (rawWords.length === 0) {
      return NextResponse.json({ error: "추가할 단어가 없습니다." }, { status: 400 });
    }

    // 기존 단어 목록 조회 (중복 확인용)
    const { data: existingWords, error: fetchErr } = await db
      .from("vocab_words")
      .select("id, word, meaning")
      .eq("vocab_test_id", id);

    if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 });

    const existingMap = new Map<string, { id: string; meaning: string }>();
    (existingWords || []).forEach((w) => {
      existingMap.set(w.word.trim().toLowerCase(), { id: w.id, meaning: w.meaning });
    });

    const toInsert: { vocab_test_id: string; word: string; meaning: string }[] = [];
    const toUpdate: { id: string; word: string; meaning: string }[] = [];
    let skippedCount = 0;
    const seenInInput = new Set<string>();

    for (const item of rawWords) {
      const w = (item.word || "").trim();
      const m = (item.meaning || "").trim();
      if (!w || !m) continue;

      const lower = w.toLowerCase();
      if (seenInInput.has(lower)) {
        skippedCount++;
        continue;
      }
      seenInInput.add(lower);

      const existing = existingMap.get(lower);
      if (existing) {
        if (body.overwriteDuplicates) {
          toUpdate.push({ id: existing.id, word: w, meaning: m });
        } else {
          skippedCount++;
        }
      } else {
        toInsert.push({ vocab_test_id: id, word: w, meaning: m });
      }
    }

    let insertedWords: any[] = [];
    if (toInsert.length > 0) {
      const { data: inserted, error: insertErr } = await db
        .from("vocab_words")
        .insert(toInsert)
        .select();
      if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 });
      insertedWords = inserted || [];
    }

    if (toUpdate.length > 0) {
      for (const item of toUpdate) {
        await db.from("vocab_words").update({ meaning: item.meaning }).eq("id", item.id);
      }
    }

    return NextResponse.json({
      ok: true,
      addedCount: toInsert.length,
      updatedCount: toUpdate.length,
      skippedCount,
      insertedWords,
    });
  }

  return NextResponse.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
}

// PUT /api/admin/vocab-tests/[id] — 제목 수정
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { title } = await req.json();
  if (!title?.trim()) return NextResponse.json({ error: "제목을 입력해주세요." }, { status: 400 });
  const db = adminClient();
  const { error } = await db.from("vocab_tests").update({ title: title.trim() }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

// DELETE /api/admin/vocab-tests/[id]
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const { id } = await params;
  // ON DELETE CASCADE handles words and wrongs
  const { error } = await db.from("vocab_tests").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
