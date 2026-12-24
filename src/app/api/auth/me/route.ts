import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { normalizeClassName } from "@/lib/classes";

export async function GET(req: NextRequest) {
  const adminAuth = req.cookies.get("admin_auth")?.value;
  const adminRole = req.cookies.get("admin_role")?.value;
  const studentId = req.cookies.get("student_id")?.value;

  if (adminAuth === "1" || studentId === "__admin__") {
    const isAssistant = adminRole === "assistant";
    return NextResponse.json({
      role: isAssistant ? "assistant" : "teacher",
      displayName: isAssistant ? "조교T" : "김웅기T",
      student: null,
    });
  }

  if (studentId) {
    try {
      const db = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
      const { data: st } = await db
        .from("students")
        .select("id, name, nickname, class_name")
        .eq("id", studentId)
        .maybeSingle();
      if (st) {
        return NextResponse.json({
          role: "student",
          displayName: st.name,
          student: {
            id: st.id,
            name: st.name,
            nickname: st.nickname || null,
            class_name: normalizeClassName(st.class_name),
          },
        });
      }
    } catch {
      // fall through to unauthenticated
    }
  }

  return NextResponse.json({
    role: null,
    displayName: null,
    student: null,
  });
}
