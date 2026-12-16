import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(req: NextRequest) {
  const studentId = req.cookies.get("student_id")?.value;
  if (!studentId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await req.formData();
  const nickname = (formData.get("nickname") as string)?.trim();
  const avatarFile = formData.get("avatar") as File | null;

  if (!nickname || nickname.length < 2) {
    return NextResponse.json({ error: "닉네임은 2자 이상이어야 합니다." }, { status: 400 });
  }

  const db = adminClient();

  // 닉네임 중복 확인
  const { data: existing } = await db
    .from("students")
    .select("id")
    .eq("nickname", nickname)
    .neq("id", studentId)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ error: "이미 사용 중인 닉네임입니다." }, { status: 409 });
  }

  let avatarUrl: string | null = null;

  // 프로필 사진 업로드
  if (avatarFile && avatarFile.size > 0) {
    const ext = avatarFile.name.split(".").pop() || "jpg";
    const path = `${studentId}.${ext}`;
    const arrayBuffer = await avatarFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await db.storage
      .from("avatars")
      .upload(path, buffer, {
        contentType: avatarFile.type,
        upsert: true,
      });

    if (!uploadError) {
      const { data: urlData } = db.storage.from("avatars").getPublicUrl(path);
      avatarUrl = urlData.publicUrl;
    }
  }

  // 저장
  const update: Record<string, string> = { nickname };
  if (avatarUrl) update.avatar_url = avatarUrl;

  const { error } = await db.from("students").update(update).eq("id", studentId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}

// 닉네임 중복 확인용
export async function GET(req: NextRequest) {
  const studentId = req.cookies.get("student_id")?.value;
  if (!studentId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const nickname = req.nextUrl.searchParams.get("nickname")?.trim();
  if (!nickname) return NextResponse.json({ available: false });

  const db = adminClient();
  const { data } = await db
    .from("students")
    .select("id")
    .eq("nickname", nickname)
    .neq("id", studentId)
    .maybeSingle();

  return NextResponse.json({ available: !data });
}
