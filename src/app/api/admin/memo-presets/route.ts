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

// GET /api/admin/memo-presets
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const { data, error } = await db
    .from("memo_presets")
    .select("id, category, text, created_at")
    .order("created_at", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const homework: string[] = [];
  const clinic: string[] = [];
  for (const row of data || []) {
    if (row.category === "homework") homework.push(row.text);
    else if (row.category === "clinic") clinic.push(row.text);
  }
  return NextResponse.json({ presets: { homework, clinic }, rows: data || [] });
}

// POST /api/admin/memo-presets  { category: 'homework' | 'clinic', text: string }
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const category = body?.category === "homework" ? "homework" : body?.category === "clinic" ? "clinic" : null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";

  if (!category || !text) {
    return NextResponse.json({ error: "카테고리와 문구를 입력해 주세요." }, { status: 400 });
  }

  const db = adminClient();
  const { data, error } = await db
    .from("memo_presets")
    .upsert({ category, text }, { onConflict: "category,text" })
    .select("id, category, text, created_at")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ row: data });
}

// DELETE /api/admin/memo-presets?category=...&text=...
export async function DELETE(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const text = searchParams.get("text");

  if (!category || !text) {
    return NextResponse.json({ error: "삭제할 문구 정보가 필요합니다." }, { status: 400 });
  }

  const db = adminClient();
  const { error } = await db
    .from("memo_presets")
    .delete()
    .eq("category", category)
    .eq("text", text);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
