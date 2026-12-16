export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { VisitsClient, StudentVisitSummary, VisitLogItem } from "./VisitsClient";

export default async function AdminVisitsPage() {
  const supabase = await createClient();

  // 1. 전체 학생 목록 조회
  const { data: students, error: studentsError } = await supabase
    .from("students")
    .select("id, name, student_code, class_name, nickname")
    .order("name", { ascending: true });

  // 2. student_visits 테이블 최근 1,000건 조회
  const { data: visits, error: visitsError } = await supabase
    .from("student_visits")
    .select("*")
    .order("visited_at", { ascending: false })
    .limit(1000);

  const tableExists = !visitsError;

  // 학생별 방문 기록 맵핑
  const studentMap: Record<string, StudentVisitSummary> = {};

  (students || []).forEach((st: any) => {
    studentMap[st.id] = {
      studentId: st.id,
      studentName: st.name,
      studentCode: st.student_code,
      className: st.class_name || null,
      nickname: st.nickname || null,
      lastVisitAt: null,
      lastPath: null,
      lastPageTitle: null,
      visitCount: 0,
      visits: [],
    };
  });

  const recentLogs: VisitLogItem[] = [];

  // 방문 기록 데이터 집계
  (visits || []).forEach((v: any) => {
    const logItem: VisitLogItem = {
      id: v.id,
      studentId: v.student_id,
      studentName: v.student_name || "알 수 없음",
      studentCode: v.student_code || "-",
      className: v.class_name || null,
      path: v.path,
      pageTitle: v.page_title,
      ipAddress: v.ip_address,
      userAgent: v.user_agent,
      visitedAt: v.visited_at,
    };
    recentLogs.push(logItem);

    const st = studentMap[v.student_id];
    if (st) {
      st.visitCount += 1;
      if (!st.lastVisitAt) {
        st.lastVisitAt = v.visited_at;
        st.lastPath = v.path;
        st.lastPageTitle = v.page_title;
      }
      if (st.visits.length < 50) {
        st.visits.push({
          id: v.id,
          path: v.path,
          pageTitle: v.page_title,
          ipAddress: v.ip_address,
          userAgent: v.user_agent,
          visitedAt: v.visited_at,
        });
      }
    }
  });

  // 최근 방문 순으로 정렬 (최근 방문 학생이 위로)
  const sortedStudents = Object.values(studentMap).sort((a, b) => {
    if (!a.lastVisitAt && !b.lastVisitAt) return a.studentName.localeCompare(b.studentName, "ko");
    if (!a.lastVisitAt) return 1;
    if (!b.lastVisitAt) return -1;
    return new Date(b.lastVisitAt).getTime() - new Date(a.lastVisitAt).getTime();
  });

  return (
    <VisitsClient
      studentsData={sortedStudents}
      recentLogs={recentLogs}
      tableExists={tableExists}
    />
  );
}
