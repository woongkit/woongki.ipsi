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

// PATCH /api/admin/resources/[id]  — 제목/본문 수정
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { title, content, target_class } = await req.json();
  if (!title?.trim()) return NextResponse.json({ error: "제목을 입력해주세요." }, { status: 400 });

  const db = adminClient();
  const { data, error } = await db
    .from("resources")
    .update({
      title: title.trim(),
      content: content?.trim() || null,
      target_class: target_class || "all",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

// DELETE /api/admin/resources/[id]
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const db = adminClient();

  // storage 파일들 먼저 삭제
  const { data: files } = await db.from("resource_files").select("file_path").eq("resource_id", id);
  if (files && files.length > 0) {
    await db.storage.from("resources").remove(files.map((f: any) => f.file_path));
  }

  const { error } = await db.from("resources").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
