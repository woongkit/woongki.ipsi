import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  for (const name of ["student_id", "admin_auth", "admin_role", "admin_role_ui"]) {
    response.cookies.set(name, "", {
      httpOnly: name !== "admin_role_ui",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });
  }
  return response;
}
