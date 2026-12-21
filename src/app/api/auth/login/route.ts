import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const { studentCode } = await request.json();
    if (!studentCode) {
      return NextResponse.json({ error: "학번/코드를 입력해주세요." }, { status: 400 });
    }

    // 관리자 특별 코드
    if (studentCode.trim() === "wkenglish1234") {
      const response = NextResponse.json({ name: "김웅기T", needsProfile: false });
      response.cookies.set("student_id", "__admin__", {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 60 * 60 * 8,
        path: "/",
      });
      response.cookies.set("admin_auth", "1", {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 60 * 60 * 8,
        path: "/",
      });
      return response;
    }

    const supabase = await createClient();
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("id, name, student_code, nickname")
      .eq("student_code", studentCode.trim())
      .single();

    if (studentError || !student) {
      // nickname 컬럼 미존재 등 에러 시 nickname 없이 재시도
      if (studentError && studentError.message?.includes("nickname")) {
        const { data: fallback } = await supabase
          .from("students")
          .select("id, name, student_code")
          .eq("student_code", studentCode.trim())
          .single();
        if (!fallback) {
          return NextResponse.json({ error: "등록되지 않은 학번/코드입니다." }, { status: 401 });
        }
        const response = NextResponse.json({ name: fallback.name, needsProfile: false });
        response.cookies.set("student_id", fallback.id, {
          httpOnly: true,
          sameSite: "lax",
          maxAge: 60 * 60 * 24 * 30,
          path: "/",
        });
        return response;
      }
      return NextResponse.json({ error: "등록되지 않은 학번/코드입니다." }, { status: 401 });
    }

    const needsProfile = !student.nickname;

    // 로그인 이벤트 로깅 (비동기 처리)
    try {
      const forwarded = request.headers.get("x-forwarded-for");
      const ip = forwarded ? forwarded.split(",")[0].trim() : request.headers.get("x-real-ip") || "unknown";
      const userAgent = request.headers.get("user-agent") || "unknown";
      
      await supabase.from("student_visits").insert({
        student_id: student.id,
        student_name: student.name,
        student_code: student.student_code,
        path: "/login",
        page_title: "학생 로그인",
        ip_address: ip.slice(0, 100),
        user_agent: userAgent.slice(0, 300),
        visited_at: new Date().toISOString(),
      });
    } catch {
      // 무시
    }

    const response = NextResponse.json({ name: student.name, needsProfile });
    response.cookies.set("student_id", student.id, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30, // 30일
      path: "/",
    });
    for (const name of ["admin_auth", "admin_role", "admin_role_ui"]) {
      response.cookies.set(name, "", {
        httpOnly: name !== "admin_role_ui",
        sameSite: "lax",
        maxAge: 0,
        path: "/",
      });
    }
    return response;

  } catch {
    return NextResponse.json({ error: "서버 오류가 발생했습니다." }, { status: 500 });
  }
}
