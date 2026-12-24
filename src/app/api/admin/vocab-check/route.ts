import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { normalizeClassName } from "@/lib/classes";

function getAdminDb() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

async function isAdminAuthenticated() {
  const cookieStore = await cookies();
  const adminAuth = cookieStore.get("admin_auth")?.value;
  const studentId = cookieStore.get("student_id")?.value;
  return Boolean(adminAuth === "1" || studentId === "__admin__");
}

function getWeekLabelFromDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "12월 4주차";
  const month = d.getMonth() + 1;
  const week = Math.min(5, Math.ceil(d.getDate() / 7));
  return `${month}월 ${week}주차`;
}

// GET /api/admin/vocab-check?sessionId=... or ?date=YYYY-MM-DD
export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  try {
    const sessionId = request.nextUrl.searchParams.get("sessionId");
    const dateParam = request.nextUrl.searchParams.get("date");
    const db = getAdminDb();

    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      const { data: dateSessions, error: dsErr } = await db
        .from("vocab_check_sessions")
        .select("id, title, class_name, test_date, total_questions, pass_score")
        .eq("test_date", dateParam)
        .order("created_at", { ascending: false });

      if (dsErr) {
        return NextResponse.json({ error: dsErr.message }, { status: 500 });
      }
      const ids = (dateSessions || []).map((s) => s.id);
      if (ids.length === 0) {
        return NextResponse.json({ sessions: [], submissions: [] });
      }
      const { data: subs, error: subErr } = await db
        .from("vocab_check_submissions")
        .select("*")
        .in("session_id", ids)
        .order("submitted_at", { ascending: false });
      if (subErr) {
        return NextResponse.json({ error: subErr.message }, { status: 500 });
      }
      return NextResponse.json({
        sessions: dateSessions || [],
        submissions: subs || [],
      });
    }

    const [{ data: sessions, error: sessErr }, { data: students }] = await Promise.all([
      db
        .from("vocab_check_sessions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      db
        .from("students")
        .select("id, name, class_name, onboarding, memo")
        .order("class_name", { ascending: true })
        .order("name", { ascending: true }),
    ]);

    if (sessErr) {
      return NextResponse.json({ error: sessErr.message }, { status: 500 });
    }

    const activeId = sessionId || sessions?.[0]?.id || null;
    let submissions: unknown[] = [];

    if (activeId) {
      const { data: subs, error: subErr } = await db
        .from("vocab_check_submissions")
        .select("*")
        .eq("session_id", activeId)
        .order("submitted_at", { ascending: false })
        .limit(300);

      if (subErr) {
        return NextResponse.json({ error: subErr.message }, { status: 500 });
      }
      submissions = subs || [];
    }

    return NextResponse.json({
      sessions: sessions || [],
      selectedSessionId: activeId,
      submissions,
      students: students || [],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "조회 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/admin/vocab-check — 새 단어 오답 QR 세션 생성
export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const className = typeof body?.class_name === "string" ? body.class_name.trim() : "전체";
    const testDate =
      typeof body?.test_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.test_date)
        ? body.test_date
        : new Date().toISOString().slice(0, 10);
    const totalQuestions = Math.max(1, Math.min(300, Number(body?.total_questions) || 50));
    const passScore = Math.max(0, Math.min(100, Number(body?.pass_score ?? 90)));
    const wordMap =
      body?.word_map && typeof body.word_map === "object" ? body.word_map : {};

    if (!title) {
      return NextResponse.json({ error: "단어시험 제목을 입력해 주세요." }, { status: 400 });
    }

    const db = getAdminDb();
    const { data, error } = await db
      .from("vocab_check_sessions")
      .insert([
        {
          title: title.slice(0, 120),
          class_name: className,
          test_date: testDate,
          total_questions: totalQuestions,
          pass_score: passScore,
          word_map: wordMap,
          is_active: true,
        },
      ])
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, session: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "생성 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// PATCH /api/admin/vocab-check — 세션 활성 토글 또는 daily_records 일괄 동기화
export async function PATCH(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    const action = body?.action;
    const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId가 필요합니다." }, { status: 400 });
    }

    const db = getAdminDb();

    if (action === "toggle_active") {
      const isActive = Boolean(body?.is_active);
      const { data, error } = await db
        .from("vocab_check_sessions")
        .update({ is_active: isActive })
        .eq("id", sessionId)
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, session: data });
    }

    if (action === "sync_daily_records") {
      const [{ data: session }, { data: subs }, { data: students }] = await Promise.all([
        db.from("vocab_check_sessions").select("*").eq("id", sessionId).single(),
        db.from("vocab_check_submissions").select("*").eq("session_id", sessionId),
        db.from("students").select("id, name, class_name"),
      ]);

      if (!session) {
        return NextResponse.json({ error: "세션을 찾을 수 없습니다." }, { status: 404 });
      }

      const recordDate = session.test_date || new Date().toISOString().slice(0, 10);
      const weekLabel =
        typeof body?.week_label === "string" && body.week_label.trim()
          ? body.week_label.trim()
          : getWeekLabelFromDate(recordDate);

      let syncedCount = 0;
      const unmatchedNames: string[] = [];

      for (const sub of subs || []) {
        const subCls = normalizeClassName(sub.class_name);
        const stu =
          (students || []).find(
            (s) => s.name === sub.student_name && normalizeClassName(s.class_name) === subCls
          ) || (students || []).find((s) => s.name === sub.student_name);

        if (!stu) {
          unmatchedNames.push(`${sub.student_name}(${sub.class_name})`);
          continue;
        }

        const { data: existingRec } = await db
          .from("daily_records")
          .select("id, attendance, homework_status, clinic_grade, weekend_summon, memo")
          .eq("student_id", stu.id)
          .eq("record_date", recordDate)
          .maybeSingle();

        const retestReq = Number(sub.score) < Number(session.pass_score ?? 90);
        const payload = {
          student_id: stu.id,
          class_name: normalizeClassName(stu.class_name),
          record_date: recordDate,
          week_label: weekLabel,
          attendance: existingRec?.attendance || "present",
          vocab_score: Number(sub.score),
          homework_status: existingRec?.homework_status || "done",
          clinic_grade: existingRec?.clinic_grade || "A",
          retest_required: retestReq,
          weekend_summon: existingRec?.weekend_summon || retestReq,
          memo: existingRec?.memo || "",
          updated_at: new Date().toISOString(),
        };

        if (existingRec?.id) {
          await db.from("daily_records").update(payload).eq("id", existingRec.id);
        } else {
          await db.from("daily_records").insert([payload]);
        }
        syncedCount += 1;
      }

      return NextResponse.json({
        ok: true,
        syncedCount,
        unmatchedNames,
        recordDate,
        weekLabel,
      });
    }

    return NextResponse.json({ error: "알 수 없는 요청입니다." }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "처리 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE /api/admin/vocab-check?submissionId=... OR ?sessionId=...
export async function DELETE(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  const submissionId = request.nextUrl.searchParams.get("submissionId");
  const sessionId = request.nextUrl.searchParams.get("sessionId");
  const db = getAdminDb();

  if (submissionId) {
    const { error } = await db
      .from("vocab_check_submissions")
      .delete()
      .eq("id", submissionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (sessionId) {
    const { error } = await db
      .from("vocab_check_sessions")
      .delete()
      .eq("id", sessionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "삭제할 ID가 필요합니다." }, { status: 400 });
}
