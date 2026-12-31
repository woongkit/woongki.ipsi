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

// GET /api/admin/daily-records
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const { data, error } = await db
    .from("daily_records")
    .select("*")
    .order("record_date", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ records: data || [] });
}

type RecordInput = {
  student_id?: string;
  class_name?: string;
  record_date?: string;
  week_label?: string;
  attendance?: string;
  vocab_entered?: boolean;
  clinic_entered?: boolean;
  vocab_score?: number;
  vocab_range?: string | null;
  homework_status?: string;
  clinic_grade?: string;
  retest_required?: boolean;
  retest_date?: string | null;
  retest_score?: number | string | null;
  retest2_date?: string | null;
  retest2_score?: number | string | null;
  retest_completed?: boolean;
  retest_reason?: string;
  weekend_summon?: boolean;
  makeup_date?: string | null;
  weekend_completed?: boolean;
  memo?: string;
  feedback_attitude?: string | null;
  feedback_diagnosis?: string | null;
  feedback_prescription?: string | null;
  feedback_sent?: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildUpsertPayload(item: RecordInput, existing: Record<string, any> | null) {
  const {
    student_id,
    class_name,
    record_date,
    week_label,
    attendance,
    vocab_entered,
    clinic_entered,
    vocab_score,
    vocab_range,
    homework_status,
    clinic_grade,
    retest_required,
    retest_date,
    retest_score,
    retest2_date,
    retest2_score,
    retest_completed,
    retest_reason,
    weekend_summon,
    makeup_date,
    weekend_completed,
    memo,
    feedback_attitude,
    feedback_diagnosis,
    feedback_prescription,
    feedback_sent,
  } = item;

  const finalAttendance = attendance ?? existing?.attendance ?? "present";
  const hasExplicitVocabData = vocab_score !== undefined;
  const hasExplicitClinicData =
    homework_status !== undefined || clinic_grade !== undefined;
  const finalVocabEntered =
    vocab_entered === true || hasExplicitVocabData || finalAttendance === "absent"
      ? true
      : vocab_entered === false
        ? Boolean(existing?.vocab_entered)
        : existing?.vocab_entered ?? true;
  const finalClinicEntered =
    clinic_entered === true || hasExplicitClinicData || finalAttendance === "absent"
      ? true
      : clinic_entered === false
        ? Boolean(existing?.clinic_entered)
        : existing?.clinic_entered ?? true;
  const finalVocab =
    vocab_score !== undefined
      ? Math.max(0, Math.min(100, Number(vocab_score)))
      : existing?.vocab_score ?? 100;
  const finalVocabRange =
    vocab_range !== undefined
      ? typeof vocab_range === "string" && vocab_range.trim()
        ? vocab_range.trim()
        : null
      : existing?.vocab_range ?? null;
  const finalHw = homework_status ?? existing?.homework_status ?? "done";
  const finalGrade = clinic_grade ?? existing?.clinic_grade ?? "A";
  const finalRetestReq =
    retest_required !== undefined
      ? Boolean(retest_required)
      : existing?.retest_required !== undefined && !hasExplicitVocabData
        ? Boolean(existing.retest_required)
        : finalVocabEntered && finalAttendance !== "absent" && finalVocab < 90;
  const finalRetestScore =
    retest_score !== undefined
      ? retest_score === null || retest_score === ""
        ? null
        : Math.max(0, Math.min(100, Number(retest_score)))
      : existing?.retest_score ?? null;
  const finalRetest2Date =
    retest2_date !== undefined
      ? typeof retest2_date === "string" && retest2_date.trim()
        ? retest2_date.trim()
        : null
      : existing?.retest2_date ?? null;
  const finalRetest2Score =
    retest2_score !== undefined
      ? retest2_score === null || retest2_score === ""
        ? null
        : Math.max(0, Math.min(100, Number(retest2_score)))
      : existing?.retest2_score ?? null;
  const finalRetestDone =
    retest_completed !== undefined
      ? Boolean(retest_completed)
      : existing?.retest_completed ?? false;
  const finalRetestReason =
    retest_reason !== undefined ? String(retest_reason).trim() : existing?.retest_reason ?? "";
  const autoSummon = false;

  const finalRetestDate =
    retest_date !== undefined
      ? typeof retest_date === "string" && retest_date.trim()
        ? retest_date.trim()
        : null
      : existing?.retest_date ?? null;
  const finalMakeupDate =
    makeup_date !== undefined
      ? typeof makeup_date === "string" && makeup_date.trim()
        ? makeup_date.trim()
        : null
      : existing?.makeup_date ?? null;
  const finalFbAttitude =
    feedback_attitude !== undefined
      ? typeof feedback_attitude === "string" && feedback_attitude.trim()
        ? feedback_attitude.trim()
        : null
      : existing?.feedback_attitude ?? null;
  const finalFbDiagnosis =
    feedback_diagnosis !== undefined
      ? typeof feedback_diagnosis === "string" && feedback_diagnosis.trim()
        ? feedback_diagnosis.trim()
        : null
      : existing?.feedback_diagnosis ?? null;
  const finalFbPrescription =
    feedback_prescription !== undefined
      ? typeof feedback_prescription === "string" && feedback_prescription.trim()
        ? feedback_prescription.trim()
        : null
      : existing?.feedback_prescription ?? null;

  const finalFbSent =
    feedback_sent !== undefined ? Boolean(feedback_sent) : existing?.feedback_sent ?? false;
  const finalFbSentAt =
    feedback_sent !== undefined
      ? feedback_sent
        ? new Date().toISOString()
        : null
      : existing?.feedback_sent_at ?? null;

  return {
    student_id: student_id!,
    class_name: class_name || existing?.class_name || "심학1",
    record_date: record_date!,
    week_label: week_label!,
    attendance: finalAttendance,
    vocab_entered: finalVocabEntered,
    clinic_entered: finalClinicEntered,
    vocab_score: finalVocab,
    vocab_range: finalVocabRange,
    homework_status: finalHw,
    clinic_grade: finalGrade,
    retest_required: finalRetestReq,
    retest_date: finalRetestDate,
    retest_score: finalRetestScore,
    retest2_date: finalRetest2Date,
    retest2_score: finalRetest2Score,
    retest_completed: finalRetestDone,
    retest_reason: finalRetestReason,
    weekend_summon: weekend_summon !== undefined ? Boolean(weekend_summon) : autoSummon,
    makeup_date: finalMakeupDate,
    weekend_completed:
      weekend_completed !== undefined
        ? Boolean(weekend_completed)
        : existing?.weekend_completed ?? false,
    memo: memo !== undefined ? String(memo).trim() : existing?.memo ?? "",
    feedback_attitude: finalFbAttitude,
    feedback_diagnosis: finalFbDiagnosis,
    feedback_prescription: finalFbPrescription,
    feedback_sent: finalFbSent,
    feedback_sent_at: finalFbSentAt,
    updated_at: new Date().toISOString(),
  };
}

// POST /api/admin/daily-records (single or bulk `items: [...]` upsert by student_id + record_date)
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const db = adminClient();

  // Bulk upsert mode
  if (Array.isArray(body?.items)) {
    const items = body.items as RecordInput[];
    if (items.length === 0) {
      return NextResponse.json({ records: [] });
    }
    for (const item of items) {
      if (!item.student_id || !item.record_date || !item.week_label) {
        return NextResponse.json(
          { error: "필수 항목(학생·날짜·주차)이 누락된 행이 있습니다." },
          { status: 400 }
        );
      }
    }

    const studentIds = Array.from(new Set(items.map((i) => i.student_id!)));
    const dates = Array.from(new Set(items.map((i) => i.record_date!)));
    const { data: existingRows } = await db
      .from("daily_records")
      .select("*")
      .in("student_id", studentIds)
      .in("record_date", dates);

    const existingMap = new Map<string, Record<string, unknown>>();
    for (const row of existingRows || []) {
      existingMap.set(`${row.student_id}::${row.record_date}`, row);
    }

    const payloads = items.map((item) =>
      buildUpsertPayload(
        item,
        existingMap.get(`${item.student_id}::${item.record_date}`) || null
      )
    );

    const { data, error } = await db
      .from("daily_records")
      .upsert(payloads, { onConflict: "student_id,record_date" })
      .select();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ records: data || [] });
  }

  const item = body as RecordInput;
  if (!item.student_id || !item.record_date || !item.week_label) {
    return NextResponse.json({ error: "필수 항목(학생·날짜·주차)이 누락되었습니다." }, { status: 400 });
  }

  const { data: existing } = await db
    .from("daily_records")
    .select("*")
    .eq("student_id", item.student_id)
    .eq("record_date", item.record_date)
    .maybeSingle();

  const payload = buildUpsertPayload(item, existing || null);

  const { data, error } = await db
    .from("daily_records")
    .upsert(payload, { onConflict: "student_id,record_date" })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ record: data });
}

// DELETE /api/admin/daily-records?student_id=...&record_date=... (출결 체크 해제)
export async function DELETE(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const studentId = req.nextUrl.searchParams.get("student_id");
  const recordDate = req.nextUrl.searchParams.get("record_date");

  if (!studentId || !recordDate) {
    return NextResponse.json({ error: "student_id와 record_date가 필요합니다." }, { status: 400 });
  }

  const db = adminClient();
  const { error } = await db
    .from("daily_records")
    .delete()
    .eq("student_id", studentId)
    .eq("record_date", recordDate);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
