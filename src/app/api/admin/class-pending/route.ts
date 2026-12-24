import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  buildClassNoticeFollowupSummary,
  CLINIC_FEEDBACK_START_DATE,
  type DailyRecord,
} from "@/lib/wk-ops";
import { normalizeClassName } from "@/lib/classes";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return (
    req.cookies.get("admin_auth")?.value === "1" ||
    req.cookies.get("student_id")?.value === "__admin__"
  );
}

// GET /api/admin/class-pending?class=심학2&date=2026-12-24
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawClass = req.nextUrl.searchParams.get("class")?.trim() || "";
  const dateParam = req.nextUrl.searchParams.get("date")?.trim() || "";

  if (!rawClass || rawClass === "all" || rawClass === "전체") {
    return NextResponse.json({
      recordDate: null,
      retest: [],
      clinicMakeup: [],
      vocabSkipped: [],
      absent: [],
      totalCount: 0,
      formattedText: "",
    });
  }

  const targetClass = normalizeClassName(rawClass);
  const db = adminClient();

  const [{ data: students }, { data: records }] = await Promise.all([
    db.from("students").select("id, name, class_name"),
    db
      .from("daily_records")
      .select("*")
      .gte("record_date", CLINIC_FEEDBACK_START_DATE)
      .order("record_date", { ascending: false })
      .limit(400),
  ]);

  const studentNameById: Record<string, string> = {};
  for (const s of students || []) {
    studentNameById[s.id] = s.name;
  }

  const summary = buildClassNoticeFollowupSummary({
    className: targetClass,
    records: (records as DailyRecord[]) || [],
    studentNameById,
    targetDate: /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : null,
  });

  return NextResponse.json(summary);
}
