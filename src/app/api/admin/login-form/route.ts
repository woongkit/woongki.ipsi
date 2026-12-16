import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const password = (formData.get("password") as string)?.trim();
  const redirectTo = (formData.get("redirect") as string) || "/";
  const safePath = redirectTo.startsWith("/") ? redirectTo : "/";
  const validPassword = (process.env.ADMIN_PASSWORD || "wkenglish1234").trim();

  if (!password || password !== validPassword) {
    return NextResponse.redirect(new URL("/admin/login?error=1", request.url));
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
