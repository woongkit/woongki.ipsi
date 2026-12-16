import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const redirectTo = request.nextUrl.searchParams.get("redirect") || "/";
  // XSS 방지: 같은 오리진 경로만 허용
  const safePath = redirectTo.startsWith("/") ? redirectTo : "/";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script>window.location.replace(${JSON.stringify(safePath)});</script></body></html>`;
  const response = new NextResponse(html, {
    headers: { "Content-Type": "text/html" },
  });
  response.cookies.set("admin_auth", "1", {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 8,
    path: "/",
  });
  return response;
}
