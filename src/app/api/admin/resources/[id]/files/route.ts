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

// POST /api/admin/resources/[id]/files  — 기존 자료에 파일 추가
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const db = adminClient();

  const formData = await req.formData();
  const files = formData.getAll("files") as File[];

  const fileRecords = [];
  for (const file of files) {
    if (!file || !file.name) continue;
    const ext = file.name.includes(".") ? file.name.split(".").pop() : "";
    const safeExt = (ext || "bin").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    const fileKey = `${Date.now()}_${crypto.randomUUID()}.${safeExt}`;
    const filePath = `${id}/${fileKey}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await db.storage
      .from("resources")
      .upload(filePath, buffer, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      console.error("[Resource Files Upload] Storage error:", uploadError);
      continue;
    }

    const { data: { publicUrl } } = db.storage.from("resources").getPublicUrl(filePath);
    fileRecords.push({
      resource_id: id,
      file_name: file.name,
      file_path: filePath,
      file_url: publicUrl,
      file_size: file.size,
      file_type: file.type || "application/octet-stream",
    });
  }

  if (fileRecords.length === 0) return NextResponse.json({ error: "업로드 실패" }, { status: 500 });

  const { data, error } = await db.from("resource_files").insert(fileRecords).select();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
