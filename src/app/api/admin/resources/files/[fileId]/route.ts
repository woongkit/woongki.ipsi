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

// DELETE /api/admin/resources/files/[fileId]
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ fileId: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { fileId } = await params;
  const db = adminClient();

  const { data: file } = await db.from("resource_files").select("file_path").eq("id", fileId).single();
  if (file) {
    await db.storage.from("resources").remove([file.file_path]);
  }

  const { error } = await db.from("resource_files").delete().eq("id", fileId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
