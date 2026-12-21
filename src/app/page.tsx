export const dynamic = "force-dynamic";

import Link from "next/link";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { HallOfFameSection, ExamHallOfFameItem } from "@/components/HallOfFameSection";
import { WK_CLASSES } from "@/lib/classes";

export default async function HomePage() {
  const cookieStore = await cookies();
  const studentId = cookieStore.get("student_id")?.value;
  const adminAuth = cookieStore.get("admin_auth")?.value;
  const adminRole = cookieStore.get("admin_role")?.value;
  const isLoggedIn = !!(studentId || adminAuth);

  const supabase = await createClient();

  let loggedStudentName: string | null = null;
  let loggedStudentRealName: string | null = null;
  let loggedStudentClass: string | null = null;
  if (studentId === "__admin__" || adminAuth === "1") {
    loggedStudentName = adminRole === "assistant" ? "조교T" : "김웅기T";
    loggedStudentRealName = loggedStudentName;
  } else if (studentId) {
    const { data: st } = await supabase
      .from("students")
      .select("name, nickname, class_name")
      .eq("id", studentId)
      .single();
    if (st) {
      loggedStudentName = st.nickname || st.name;
      loggedStudentRealName = st.name;
      loggedStudentClass = st.class_name || null;
    }
  }

  const { data: pinnedNotices } = await supabase
    .from("notices")
    .select("id, title, created_at")
    .eq("is_pinned", true)
    .order("created_at", { ascending: false })
    .limit(4);

  const { data: activeExam } = await supabase
    .from("exams")
    .select("*")
    .eq("is_active", true)
    .neq("type", "homework")
    .order("exam_date", { ascending: false })
    .limit(1)
    .single();

  const { data: activeHomeworks } = await supabase
    .from("exams")
    .select("*, questions(question_number)")
    .eq("is_active", true)
    .eq("type", "homework")
    .order("sort_order", { ascending: true, nullsFirst: false })
    .order("exam_date", { ascending: false });

  const { data: publishedExams } = await supabase
    .from("exams")
    .select("id, title, exam_date, type")
    .eq("is_published", true)
    .or("type.is.null,type.neq.homework")
    .order("exam_date", { ascending: false });

  let examHallOfFameList: ExamHallOfFameItem[] = [];

  if (publishedExams && publishedExams.length > 0) {
    const examIds = publishedExams.map((e) => e.id);

    const [{ data: top5Submissions }, { data: allScores }] = await Promise.all([
      supabase
        .from("submissions")
        .select(
          "id, exam_id, student_id, student_name, score, total_points, percentage, rank, students(name, class_name, nickname, avatar_url)"
        )
        .in("exam_id", examIds)
        .gt("score", 0)
        .not("rank", "is", null)
        .neq("student_name", "김웅기")
        .lte("rank", 5)
        .order("rank", { ascending: true }),
      supabase
        .from("submissions")
        .select("exam_id, percentage")
        .in("exam_id", examIds)
        .gt("score", 0),
    ]);

    examHallOfFameList = publishedExams.map((exam) => {
      const examRankings = (top5Submissions || []).filter((r: any) => r.exam_id === exam.id);
      const examScores = (allScores || [])
        .filter((s: any) => s.exam_id === exam.id)
        .map((s: any) => s.percentage);
      const examStats =
        examScores.length > 0
          ? {
              count: examScores.length,
              avg: Math.round(examScores.reduce((a, b) => a + b, 0) / examScores.length),
              max: Math.max(...examScores),
            }
          : { count: 0, avg: 0, max: 0 };

      return {
        exam,
        stats: examStats,
        rankings: examRankings as any,
      };
    });
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="home" />

      <main className="flex-1">
        {/* ── HERO (1:1 Juice AI Swiss Editorial Typography) ── */}
        <section className="bg-white pt-16 sm:pt-32 pb-16 sm:pb-24">
          <div className="jp-container">
            {loggedStudentName && (
              <div className="mb-6">
                <span className="inline-flex items-center gap-2 px-3 py-1 wk-chip-live text-[12px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#789B86]" />
                  <span>
                    {loggedStudentClass ? `${loggedStudentClass} · ` : ""}
                    {loggedStudentName}님 접속 중
                  </span>
                </span>
              </div>
            )}

            <div className="w-full">
              <h1 className="jp-hero-wordmark">
                WOONGKEY
                <br />
                ENGLISH
              </h1>
            </div>

            <p className="mt-10 sm:mt-16 max-w-[780px] jp-display-title">
              오직 {loggedStudentRealName || "학생 여러분"}만을 위한
              <br />
              학습 플랫폼.
            </p>

            <p className="mt-6 text-[15px] sm:text-[16px] leading-[26px] text-[#777777] max-w-[640px]">
              입시는이쌤 김웅기T 고등부 영어 학습 포털
              <br />
              — 실시간 시험·과제 채점, 성적 추이, 반별 자료 및 복습 영상
            </p>

            <div className="mt-14 sm:mt-24 flex items-center gap-7 sm:gap-10 flex-wrap">
              <Link
                href={isLoggedIn ? "/student" : "/login"}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111113] hover:bg-[#333333] text-white text-[15px] font-medium transition-colors"
              >
                <span>{isLoggedIn ? "마이페이지" : "학생 로그인"}</span>
                <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
              </Link>
              <Link
                href="/resources"
                className="group inline-flex items-center gap-1.5 text-[16px] sm:text-[18px] font-medium text-[#777777] hover:text-[#111113] transition-colors"
              >
                <span>자료실</span>
                <ArrowUpRight
                  className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  strokeWidth={1.5}
                />
              </Link>
              <Link
                href="/archive"
                className="group inline-flex items-center gap-1.5 text-[16px] sm:text-[18px] font-medium text-[#777777] hover:text-[#111113] transition-colors"
              >
                <span>시험 아카이브</span>
                <ArrowUpRight
                  className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  strokeWidth={1.5}
                />
              </Link>
            </div>

            {/* ── 4-CLASS SWISS VERTICAL-HAIRLINE TIMETABLE STRIP (No boxes, no truncation!) ── */}
            <div
              className="mt-16 sm:mt-28 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-b border-[#DDDDDD]"
              aria-label="반별 수업 시간표"
            >
              {WK_CLASSES.map((cls, idx) => (
                <div
                  key={cls.id}
                  className={`py-6 px-0 sm:px-6 lg:px-7 flex flex-col justify-end min-h-[124px] border-b lg:border-b-0 border-[#DDDDDD] last:border-b-0 ${
                    idx < WK_CLASSES.length - 1 ? "lg:border-r lg:border-[#DDDDDD]" : ""
                  } ${idx % 2 === 0 ? "sm:border-r sm:border-[#DDDDDD]" : ""} ${
                    idx === 0 ? "lg:pl-0" : ""
                  }`}
                >
                  <span className="text-[13px] text-[#777777] mb-2">
                    {cls.id} · 김웅기T
                  </span>
                  <span className="text-[16px] font-semibold text-[#111113] mb-1">
                    {cls.label}
                  </span>
                  <span className="text-[13.5px] leading-[20px] text-[#111113] wk-nums">
                    {cls.schedule}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── SECTION 01: LIVE EXAM ── */}
        <section id="live-exam" className="pt-8 sm:pt-12">
          <div className="jp-container">
            <div className="flex items-center justify-between pb-6 border-b border-[#DDDDDD] gap-4">
              <span className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
                01 / LIVE EXAM
              </span>
              <span className="inline-flex items-center justify-center px-3 py-2 bg-[#111113] text-white text-[12px] wk-nums">
                {activeExam ? "1 ACTIVE" : "STANDBY"}
              </span>
            </div>

            <div className="pt-9">
              {activeExam ? (
                <article className="py-8 border-b border-[#DDDDDD] grid grid-cols-1 lg:grid-cols-[220px_1fr_240px] gap-6 items-start">
                  <div className="wk-display text-[16px] text-[#111113] wk-nums">01</div>

                  <div>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center px-3 py-1 rounded-full wk-chip-live text-[13px] font-medium">
                        NOW TESTING
                      </span>
                      {activeExam.target_class && (
                        <span className="text-[12px] tracking-[0.05em] uppercase text-[#777777]">
                          {activeExam.target_class === "all" ? "WK-ALL" : activeExam.target_class}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-5 jp-display-title">{activeExam.title}</h2>
                  </div>

                  <div className="lg:text-right flex flex-col lg:items-end">
                    <div className="wk-display text-[16px] text-[#111113] wk-nums">
                      {new Date(activeExam.exam_date).toLocaleDateString("ko-KR", {
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                      })}
                    </div>
                    <Link
                      href={`/exam/${activeExam.id}`}
                      className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-[#111113] hover:bg-[#444444] text-white text-[14px] transition-colors w-fit"
                    >
                      <span>시험 응시하기</span>
                      <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
                    </Link>
                  </div>
                </article>
              ) : (
                <div className="py-12 border-b border-[#EEEEEE] grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-4">
                  <span className="wk-display text-[14px] text-[#888888]">—</span>
                  <div>
                    <p className="text-[18px] font-semibold text-[#111113]">
                      현재 진행 중인 정규 시험이 없습니다.
                    </p>
                    <p className="text-[14px] text-[#777777] mt-1">
                      시험이 시작되면 이 영역이 실시간으로 활성화됩니다.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ── SECTION 02: ACTIVE HOMEWORK ── */}
        {activeHomeworks && activeHomeworks.length > 0 && (
          <section id="homework" className="pt-24 sm:pt-36">
            <div className="jp-container">
              <div className="flex items-center justify-between pb-6 border-b border-[#DDDDDD] gap-4">
                <span className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
                  02 / ACTIVE HOMEWORK
                </span>
                <span className="inline-flex items-center justify-center px-3 py-2 bg-[#111113] text-white text-[12px] wk-nums">
                  {activeHomeworks.length}
                </span>
              </div>

              <div className="pt-4">
                {activeHomeworks.map((hw: any, idx: number) => {
                  const qNums: number[] = (hw.questions || []).map((q: any) => q.question_number);
                  const min = qNums.length > 0 ? Math.min(...qNums) : null;
                  const max = qNums.length > 0 ? Math.max(...qNums) : null;
                  const indexStr = String(idx + 1).padStart(2, "0");

                  return (
                    <article
                      key={hw.id}
                      className="py-7 border-b border-[#DDDDDD] grid grid-cols-1 lg:grid-cols-[220px_1fr_240px] gap-6 items-start"
                    >
                      <div className="wk-display text-[16px] text-[#111113] wk-nums">
                        {indexStr}
                      </div>

                      <div>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center px-3 py-1 rounded-full wk-chip-amber text-[13px] font-medium">
                            OPEN
                          </span>
                          {min !== null && (
                            <span className="text-[12px] tracking-[0.05em] text-[#777777] wk-nums">
                              #{min} – #{max}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-4 jp-display-title">{hw.title}</h3>
                        <Link
                          href={`/homework/${hw.id}`}
                          className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-[#111113] hover:bg-[#444444] text-white text-[14px] transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                          <span>과제 제출하기</span>
                        </Link>
                      </div>

                      <div className="lg:text-right wk-display text-[15px] text-[#111113] wk-nums">
                        {hw.exam_date
                          ? new Date(hw.exam_date).toLocaleDateString("ko-KR", {
                              year: "numeric",
                              month: "2-digit",
                              day: "2-digit",
                            })
                          : ""}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ── SECTION 03: HALL OF FAME ── */}
        {examHallOfFameList.length > 0 && <HallOfFameSection examList={examHallOfFameList} />}

        {/* ── SECTION 04: NOTICES ── */}
        {pinnedNotices && pinnedNotices.length > 0 && (
          <section id="notices" className="pt-24 sm:pt-36 pb-10">
            <div className="jp-container">
              <div className="flex items-center justify-between pb-6 border-b border-[#DDDDDD] gap-4">
                <span className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
                  04 / NOTICES
                </span>
                <div className="flex items-center gap-6">
                  <span className="inline-flex items-center justify-center px-3 py-2 bg-[#111113] text-white text-[12px] wk-nums">
                    {pinnedNotices.length}
                  </span>
                  <Link
                    href="/notice"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#111113] hover:opacity-70 transition-opacity"
                  >
                    <span>전체 공지</span>
                    <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </Link>
                </div>
              </div>

              <div className="pt-4">
                {pinnedNotices.map((notice) => (
                  <Link
                    key={notice.id}
                    href={`/notice/${notice.id}`}
                    className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-3 lg:gap-5 items-baseline py-6 border-b border-[#DDDDDD] group"
                  >
                    <span className="wk-display text-[15px] text-[#777777] wk-nums">
                      {new Date(notice.created_at).toLocaleDateString("ko-KR", {
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                      })}
                    </span>
                    <span className="text-[24px] sm:text-[36px] leading-[1.18] font-bold tracking-[-0.03em] text-[#111113] group-hover:translate-x-1 transition-transform">
                      {notice.title}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
