import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const studentId = cookieStore.get("student_id")?.value;

    // 비로그인 사용자이거나 관리자 계정인 경우 추적 제외
    if (!studentId || studentId === "__admin__") {
      return NextResponse.json({ ok: true, skipped: "not_student" });
    }

    const body = await request.json().catch(() => ({}));
    const path = typeof body?.path === "string" ? body.path : "/";
    const pageTitle = typeof body?.pageTitle === "string" ? body.pageTitle : null;

    // 관리자 관련 경로는 학생 활동이 아니므로 제외
    if (path.startsWith("/admin") || path.startsWith("/api")) {
      return NextResponse.json({ ok: true, skipped: "admin_path" });
    }

    const supabase = await createClient();

    // 1. 학생 기본 정보 조회
    const { data: student } = await supabase
      .from("students")
      .select("id, name, student_code, class_name")
      .eq("id", studentId)
      .single();

    if (!student) {
      return NextResponse.json({ ok: true, skipped: "student_not_found" });
    }

    // IP 및 User-Agent 추출
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : request.headers.get("x-real-ip") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    // 2. student_visits 테이블에 방문 로그 기록
    const { error: insertError } = await supabase.from("student_visits").insert({
      student_id: student.id,
      student_name: student.name,
      student_code: student.student_code,
      class_name: student.class_name,
      path: path.slice(0, 300),
      page_title: pageTitle ? pageTitle.slice(0, 150) : null,
      ip_address: ip.slice(0, 100),
      user_agent: userAgent.slice(0, 300),
      visited_at: new Date().toISOString(),
    });

    if (insertError) {
      // 테이블이 아직 없거나 schema cache 에러인 경우에도 안전하게 무시
      return NextResponse.json({ ok: false, error: insertError.message }, { status: 200 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "Internal error" }, { status: 200 });
  }
}
