import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return req.cookies.get("admin_auth")?.value === "1";
}

// GET /api/admin/students/trend?studentId=xxx  OR  ?studentName=yyy
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const studentId = req.nextUrl.searchParams.get("studentId");
  const studentName = req.nextUrl.searchParams.get("studentName");

  if (!studentId && !studentName) {
    return NextResponse.json({ error: "studentId 또는 studentName이 필요합니다." }, { status: 400 });
  }

  const db = adminClient();
  let className: string | null = null;
  let subsData: any[] | null = null;

  if (studentId) {
    const [{ data: student }, { data: subs }] = await Promise.all([
      db.from("students").select("class_name").eq("id", studentId).single(),
      db.from("submissions")
        .select("exam_id, score, total_points, percentage, rank, submitted_at, exams(title, exam_date, is_published, type)")
        .eq("student_id", studentId)
        .order("submitted_at", { ascending: true }),
    ]);
    className = student?.class_name || null;
    subsData = subs;
  } else {
    const { data: subs } = await db
      .from("submissions")
      .select("exam_id, score, total_points, percentage, rank, submitted_at, exams(title, exam_date, is_published, type)")
      .is("student_id", null)
      .eq("student_name", studentName!)
      .order("submitted_at", { ascending: true });
    subsData = subs;
  }

  const filtered = (subsData || []).filter(
    (s: any) => s.exams?.is_published && s.exams?.exam_date && s.exams?.type !== "homework"
  );

  // 날짜순(오래된 시험 -> 최신 시험)으로 정렬하여 추이 선이 시간 순서대로 그려지도록 보장
  filtered.sort((a: any, b: any) => {
    const timeA = new Date(a.exams?.exam_date).getTime() || (a.submitted_at ? new Date(a.submitted_at).getTime() : 0);
    const timeB = new Date(b.exams?.exam_date).getTime() || (b.submitted_at ? new Date(b.submitted_at).getTime() : 0);
    return timeA - timeB;
  });

  // 시험별 응시 인원 카운트 + 평균 퍼센테이지
  const examIds = [...new Set(filtered.map((s: any) => s.exam_id))];
  const countMap: Record<string, number> = {};
  const avgMap: Record<string, number> = {};
  if (examIds.length > 0) {
    const { data: countData } = await db
      .from("submissions")
      .select("exam_id, percentage")
      .in("exam_id", examIds)
      .gt("score", 0);
    const pctGroups: Record<string, number[]> = {};
    (countData || []).forEach((row: any) => {
      countMap[row.exam_id] = (countMap[row.exam_id] || 0) + 1;
      if (!pctGroups[row.exam_id]) pctGroups[row.exam_id] = [];
      pctGroups[row.exam_id].push(row.percentage || 0);
    });
    Object.entries(pctGroups).forEach(([eid, pcts]) => {
      avgMap[eid] = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
    });
  }

  const submissions = filtered.map((s: any) => ({
    examTitle: s.exams.title,
    examDate: s.exams.exam_date,
    score: s.score,
    totalPoints: s.total_points,
    percentage: s.percentage,
    rank: s.rank,
    examStudentCount: countMap[s.exam_id] || null,
    examAvgPercentage: avgMap[s.exam_id] ?? null,
  }));

  return NextResponse.json({ submissions, className });
}
