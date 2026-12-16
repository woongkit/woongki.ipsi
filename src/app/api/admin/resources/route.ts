import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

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

// GET /api/admin/resources
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();
  const { data, error } = await db
    .from("resources")
    .select("*, resource_files(*)")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

// POST /api/admin/resources  (FormData: title, content, files[])
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = adminClient();

  const formData = await req.formData();
  const title = (formData.get("title") as string)?.trim();
  const content = (formData.get("content") as string)?.trim() || null;
  const target_class = (formData.get("target_class") as string)?.trim() || "all";
  const files = formData.getAll("files") as File[];

  if (!title) return NextResponse.json({ error: "제목을 입력해주세요." }, { status: 400 });

  // 1. 자료 레코드 생성
  const { data: resource, error: resError } = await db
    .from("resources")
    .insert({ title, content, target_class, is_dorm: false })
    .select()
    .single();
  if (resError) return NextResponse.json({ error: resError.message }, { status: 500 });

  // 2. 파일 업로드
  const fileRecords = [];
  for (const file of files) {
    if (!file || !file.name) continue;
    const ext = file.name.includes(".") ? file.name.split(".").pop() : "";
    const safeExt = (ext || "bin").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    const fileKey = `${Date.now()}_${crypto.randomUUID()}.${safeExt}`;
    const filePath = `${resource.id}/${fileKey}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await db.storage
      .from("resources")
      .upload(filePath, buffer, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      console.error("[Resources Upload] Storage upload error:", uploadError);
      continue;
    }

    const { data: { publicUrl } } = db.storage.from("resources").getPublicUrl(filePath);
    fileRecords.push({
      resource_id: resource.id,
      file_name: file.name,
      file_path: filePath,
      file_url: publicUrl,
      file_size: file.size,
      file_type: file.type || "application/octet-stream",
    });
  }

  if (fileRecords.length > 0) {
    await db.from("resource_files").insert(fileRecords);
  }

  const { data: full } = await db
    .from("resources")
    .select("*, resource_files(*)")
    .eq("id", resource.id)
    .single();

  return NextResponse.json(full);
}
