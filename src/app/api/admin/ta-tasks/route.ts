import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function getAdminRole(req: NextRequest): "teacher" | "assistant" | null {
  const authed =
    req.cookies.get("admin_auth")?.value === "1" ||
    req.cookies.get("student_id")?.value === "__admin__";
  if (!authed) return null;
  return req.cookies.get("admin_role")?.value === "assistant" ? "assistant" : "teacher";
}

// GET /api/admin/ta-tasks?date=YYYY-MM-DD
export async function GET(req: NextRequest) {
  const role = getAdminRole(req);
  if (!role) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const date = req.nextUrl.searchParams.get("date");
  const db = adminClient();
  let query = db
    .from("ta_tasks")
    .select("*")
    .order("is_done", { ascending: true })
    .order("priority", { ascending: true }) // 'high' < 'normal' alphabetically
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    query = query.eq("task_date", date);
  } else {
    query = query.order("task_date", { ascending: false }).limit(100);
  }

  const [{ data, error }, handoverRes] = await Promise.all([
    query,
    date && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? db.from("ta_handovers").select("*").eq("task_date", date).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({
    tasks: data || [],
    handover: handoverRes.data || null,
    role,
  });
}

// PUT /api/admin/ta-tasks — 날짜별 줄글 전달사항 저장(강사) / 확인 체크(강사·조교)
export async function PUT(req: NextRequest) {
  const role = getAdminRole(req);
  if (!role) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const task_date = String(body?.task_date || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(task_date)) {
    return NextResponse.json({ error: "올바른 날짜(YYYY-MM-DD)가 필요합니다." }, { status: 400 });
  }

  const db = adminClient();

  // TA or Teacher acknowledge toggle
  if (body?.action === "acknowledge") {
    const ack = Boolean(body?.acknowledged);
    const { data: existing } = await db
      .from("ta_handovers")
      .select("*")
      .eq("task_date", task_date)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "확인할 전달사항이 없습니다." }, { status: 404 });
    }

    const { data, error } = await db
      .from("ta_handovers")
      .update({
        acknowledged_at: ack ? new Date().toISOString() : null,
        acknowledged_by: ack ? (role === "assistant" ? "조교T" : "김웅기T") : "",
      })
      .eq("task_date", task_date)
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ handover: data });
  }

  // Teacher-only freeform prose handover save
  if (role === "assistant") {
    return NextResponse.json({ error: "전달사항 작성·수정은 강사 계정에서만 가능합니다." }, { status: 403 });
  }

  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const { data: prev } = await db
    .from("ta_handovers")
    .select("*")
    .eq("task_date", task_date)
    .maybeSingle();

  const contentChanged = (prev?.content || "").trim() !== content;

  const { data, error } = await db
    .from("ta_handovers")
    .upsert(
      {
        task_date,
        content,
        updated_at: new Date().toISOString(),
        acknowledged_at: content && contentChanged ? null : prev?.acknowledged_at ?? null,
        acknowledged_by: content && contentChanged ? "" : prev?.acknowledged_by ?? "",
      },
      { onConflict: "task_date" }
    )
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ handover: data });
}

// POST /api/admin/ta-tasks — 강사 전용 (단건 또는 여러 줄 일괄 등록)
export async function POST(req: NextRequest) {
  const role = getAdminRole(req);
  if (!role) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (role === "assistant") {
    return NextResponse.json({ error: "업무 등록은 강사 계정에서만 가능합니다." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const db = adminClient();

  if (Array.isArray(body.items)) {
    const rows = body.items
      .map((item: any, idx: number) => ({
        task_date: String(item.task_date || body.task_date || "").trim(),
        class_name: String(item.class_name || body.class_name || "전체").trim() || "전체",
        title: String(item.title || "").trim(),
        note: String(item.note || "").trim(),
        priority: item.priority === "high" ? "high" : "normal",
        sort_order: Number(item.sort_order ?? idx),
      }))
      .filter((r: any) => /^\d{4}-\d{2}-\d{2}$/.test(r.task_date) && r.title.length > 0);

    if (rows.length === 0) {
      return NextResponse.json({ error: "등록할 업무 내용을 입력해주세요." }, { status: 400 });
    }

    const { data, error } = await db.from("ta_tasks").insert(rows).select("*");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ tasks: data || [] });
  }

  const task_date = String(body.task_date || "").trim();
  const title = String(body.title || "").trim();
  const class_name = String(body.class_name || "전체").trim() || "전체";
  const note = String(body.note || "").trim();
  const priority = body.priority === "high" ? "high" : "normal";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(task_date) || !title) {
    return NextResponse.json({ error: "날짜와 업무 내용을 입력해주세요." }, { status: 400 });
  }

  const { data, error } = await db
    .from("ta_tasks")
    .insert({ task_date, class_name, title, note, priority })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ task: data });
}

// PATCH /api/admin/ta-tasks — 완료 체크(강사·조교 모두 가능) / 내용 수정(강사 전용)
export async function PATCH(req: NextRequest) {
  const role = getAdminRole(req);
  if (!role) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) return NextResponse.json({ error: "업무 ID가 필요합니다." }, { status: 400 });

  const updates: Record<string, unknown> = {};

  if (body.is_done !== undefined) {
    const done = Boolean(body.is_done);
    updates.is_done = done;
    updates.completed_at = done ? new Date().toISOString() : null;
    updates.completed_by = done ? (role === "assistant" ? "조교T" : "김웅기T") : "";
  }

  if (role === "teacher") {
    if (body.title !== undefined) {
      const t = String(body.title).trim();
      if (!t) return NextResponse.json({ error: "업무 내용을 입력해주세요." }, { status: 400 });
      updates.title = t;
    }
    if (body.note !== undefined) updates.note = String(body.note).trim();
    if (body.class_name !== undefined) updates.class_name = String(body.class_name).trim() || "전체";
    if (body.priority !== undefined) {
      updates.priority = body.priority === "high" ? "high" : "normal";
    }
    if (body.task_date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(String(body.task_date))) {
      updates.task_date = String(body.task_date);
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "변경할 항목이 없습니다." }, { status: 400 });
  }

  const db = adminClient();
  const { data, error } = await db
    .from("ta_tasks")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ task: data });
}

// DELETE /api/admin/ta-tasks?id=... — 강사 전용
export async function DELETE(req: NextRequest) {
  const role = getAdminRole(req);
  if (!role) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (role === "assistant") {
    return NextResponse.json({ error: "업무 삭제는 강사 계정에서만 가능합니다." }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "삭제할 ID가 필요합니다." }, { status: 400 });

  const db = adminClient();
  const { error } = await db.from("ta_tasks").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
