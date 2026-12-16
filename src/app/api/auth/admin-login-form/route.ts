import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const code = (formData.get("code") as string)?.trim();
  const redirectTo = (formData.get("redirect") as string) || "/";
  const safePath = redirectTo.startsWith("/") ? redirectTo : "/";

  if (code !== "wkenglish1234") {
    return NextResponse.redirect(new URL("/login?error=1", request.url));
  }

  const response = NextResponse.redirect(new URL(safePath, request.url));
  response.cookies.set("admin_auth", "1", {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 8,
    path: "/",
  });
  return response;
}
