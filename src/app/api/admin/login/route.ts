import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const { password, role } = await request.json();
  const requestedRole = role === "assistant" ? "assistant" : "owner";

  const ownerPassword = (process.env.ADMIN_PASSWORD || "wkenglish1234").trim();
  const assistantPassword = (process.env.ASSISTANT_PASSWORD || "wkta1234").trim();

  const input = String(password || "").trim();
  if (!input) {
    return NextResponse.json({ error: "비밀번호를 입력해주세요." }, { status: 400 });
  }

  const valid =
    requestedRole === "assistant"
      ? input === assistantPassword
      : input === ownerPassword;

  if (!valid) {
    return NextResponse.json(
      {
        error:
          requestedRole === "assistant"
            ? "조교 비밀번호가 올바르지 않습니다."
            : "관리자 비밀번호가 올바르지 않습니다.",
      },
      { status: 401 }
    );
  }

  const maxAge = 60 * 60 * 8; // 8시간
  const response = NextResponse.json({ ok: true, role: requestedRole });
  response.cookies.set("admin_auth", "1", {
    httpOnly: true,
    sameSite: "lax",
    maxAge,
    path: "/",
  });
  response.cookies.set("admin_role", requestedRole, {
    httpOnly: true,
    sameSite: "lax",
    maxAge,
    path: "/",
  });
  response.cookies.set("admin_role_ui", requestedRole, {
    httpOnly: false,
    sameSite: "lax",
    maxAge,
    path: "/",
  });
  // 이전 학생 테스트 세션 쿠키가 남아있지 않도록 관리자 세션으로 덮어씀
  response.cookies.set("student_id", "__admin__", {
    httpOnly: true,
    sameSite: "lax",
    maxAge,
    path: "/",
  });
  return response;
}
