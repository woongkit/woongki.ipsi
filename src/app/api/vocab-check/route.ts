import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  calcVocabScore,
  VOCAB_CLASS_OPTIONS,
  type VocabWordEntry,
} from "@/lib/vocab-check";

const VALID_CLASSES = new Set<string>(VOCAB_CLASS_OPTIONS);

function getAdminDb() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

// GET /api/vocab-check — 학생 무로그인용 활성 단어시험 목록 조회
export async function GET(request: NextRequest) {
  try {
    const sessionId = request.nextUrl.searchParams.get("sessionId");
    const db = getAdminDb();

    let query = db
      .from("vocab_check_sessions")
      .select("id, title, class_name, test_date, total_questions, pass_score, is_active, created_at")
      .order("created_at", { ascending: false })
      .limit(30);

    if (sessionId) {
      query = query.eq("id", sessionId);
    } else {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ sessions: data || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "조회 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/vocab-check — 학생 무로그인 단어 오답 번호 제출
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }

    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const className = typeof body.className === "string" ? body.className.trim() : "";
    const studentName = typeof body.studentName === "string" ? body.studentName.trim() : "";
    const rawWrong = Array.isArray(body.wrongNumbers) ? body.wrongNumbers : [];

    if (!sessionId) {
      return NextResponse.json({ error: "단어시험을 선택해 주세요." }, { status: 400 });
    }
    if (!VALID_CLASSES.has(className)) {
      return NextResponse.json({ error: "수강 반을 선택해 주세요." }, { status: 400 });
    }
    if (!studentName) {
      return NextResponse.json({ error: "이름을 입력해 주세요." }, { status: 400 });
    }

    const db = getAdminDb();
    const { data: session, error: sessErr } = await db
      .from("vocab_check_sessions")
      .select("*")
      .eq("id", sessionId)
      .single();

    if (sessErr || !session) {
      return NextResponse.json({ error: "해당 단어시험을 찾을 수 없습니다." }, { status: 404 });
    }

    const totalQuestions = Number(session.total_questions) || 50;
    const passScore = Number(session.pass_score) ?? 90;

    const wrongNumbers: number[] = Array.from(
      new Set<number>(
        rawWrong
          .map((n: unknown) => Number(n))
          .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= totalQuestions)
      )
    ).sort((a, b) => a - b);

    const wrongCount = wrongNumbers.length;
    const score = calcVocabScore(wrongCount, totalQuestions);
    const passed = score >= passScore;
    const trimmedName = studentName.slice(0, 40);

    // 동일 시험·반·이름 기존 제출이 있으면 덮어쓰기 (오타 수정 시 중복 방지)
    const { data: existing } = await db
      .from("vocab_check_submissions")
      .select("id")
      .eq("session_id", sessionId)
      .eq("class_name", className)
      .eq("student_name", trimmedName)
      .limit(1)
      .maybeSingle();

    let saved;
    if (existing?.id) {
      const { data, error } = await db
        .from("vocab_check_submissions")
        .update({
          wrong_numbers: wrongNumbers,
          wrong_count: wrongCount,
          total_questions: totalQuestions,
          score,
          passed,
          submitted_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      saved = data;
    } else {
      const { data, error } = await db
        .from("vocab_check_submissions")
        .insert([
          {
            session_id: sessionId,
            class_name: className,
            student_name: trimmedName,
            wrong_numbers: wrongNumbers,
            wrong_count: wrongCount,
            total_questions: totalQuestions,
            score,
            passed,
          },
        ])
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      saved = data;
    }

    const wordMap = (session.word_map || {}) as Record<string, VocabWordEntry>;
    const wrongWords = wrongNumbers
      .map((num) => {
        const entry = wordMap[String(num)];
        return entry ? { num, word: entry.word, meaning: entry.meaning } : null;
      })
      .filter(Boolean);

    return NextResponse.json({
      ok: true,
      updatedExisting: Boolean(existing?.id),
      sessionTitle: session.title,
      passScore,
      submission: saved,
      wrongWords,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "제출 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
