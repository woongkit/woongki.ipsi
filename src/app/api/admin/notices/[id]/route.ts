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

// PATCH /api/admin/notices/[id] — update (edit title/content/target_class or toggle pin)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const updatePayload: Record<string, unknown> = {};

  if (body.title !== undefined) {
    const trimmed = String(body.title).trim();
    if (!trimmed) {
      return NextResponse.json({ error: "제목을 입력해주세요." }, { status: 400 });
    }
    updatePayload.title = trimmed;
  }
  if (body.content !== undefined) {
    const trimmed = String(body.content).trim();
    if (!trimmed) {
      return NextResponse.json({ error: "내용을 입력해주세요." }, { status: 400 });
    }
    updatePayload.content = trimmed;
  }
  if (body.is_pinned !== undefined) {
    updatePayload.is_pinned = Boolean(body.is_pinned);
  }
  if (body.target_class !== undefined) {
    const tc = typeof body.target_class === "string" ? body.target_class.trim() : "";
    updatePayload.target_class = tc && tc !== "전체" ? tc : null;
  }

  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json({ error: "변경할 항목이 없습니다." }, { status: 400 });
  }

  const { data, error } = await adminClient()
    .from("notices")
    .update(updatePayload)
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

// DELETE /api/admin/notices/[id] — delete
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const { error } = await adminClient()
    .from("notices")
    .delete()
    .eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
