export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ArrowUpRight } from "lucide-react";

export default async function ArchivePage() {
  const cookieStore = await cookies();
  const studentId = cookieStore.get("student_id")?.value;

  const supabase = await createClient();

  const { data: exams } = await supabase
    .from("exams")
    .select("id, title, exam_date, type, questions(question_number)")
    .eq("is_published", true)
    .eq("is_active", false)
    .order("exam_date", { ascending: false });

  const sorted = [...(exams || [])].sort((a: any, b: any) => {
    const aIsHw = a.type === "homework";
    const bIsHw = b.type === "homework";
    if (aIsHw !== bIsHw) return aIsHw ? 1 : -1;
    if (aIsHw && bIsHw) {
      const aMin =
        a.questions?.length > 0
          ? Math.min(...a.questions.map((q: any) => q.question_number))
          : 9999;
      const bMin =
        b.questions?.length > 0
          ? Math.min(...b.questions.map((q: any) => q.question_number))
          : 9999;
      return aMin - bMin;
    }
    return 0;
  });

  const examIds = sorted.map((e: any) => e.id);

  const [{ data: allSubs }, { data: mySubs }] = await Promise.all([
    examIds.length > 0
      ? supabase.from("submissions").select("exam_id, percentage").in("exam_id", examIds)
      : Promise.resolve({ data: [] }),
    studentId && examIds.length > 0
      ? supabase
          .from("submissions")
          .select("exam_id, score, total_points, rank")
          .eq("student_id", studentId)
          .in("exam_id", examIds)
      : Promise.resolve({ data: [] }),
  ]);

  const statsMap: Record<string, { count: number; avg: number; max: number }> = {};
  for (const s of (allSubs as any[]) || []) {
    if (!statsMap[s.exam_id]) statsMap[s.exam_id] = { count: 0, avg: 0, max: 0 };
    statsMap[s.exam_id].count += 1;
    statsMap[s.exam_id].avg += s.percentage;
    if (s.percentage > statsMap[s.exam_id].max) statsMap[s.exam_id].max = s.percentage;
  }
  for (const id of examIds) {
    if (statsMap[id]) statsMap[id].avg = Math.round(statsMap[id].avg / statsMap[id].count);
  }

  const mySubMap: Record<string, any> = {};
  for (const s of (mySubs as any[]) || []) mySubMap[s.exam_id] = s;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="archive" />

      <main className="flex-1 jp-container py-12 sm:py-16 space-y-10">
        <section className="pb-8 border-b border-[#DDDDDD]">
          <p className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
            RECORDS &amp; ANALYSIS
          </p>
          <h1 className="mt-2 jp-display-title">ARCHIVE</h1>
          <p className="text-[15px] text-[#777777] mt-3">
            지난 시험 및 과제의 문제·정답·해설·통계 아카이브
          </p>
        </section>

        {!exams || exams.length === 0 ? (
          <div className="py-16 border-b border-[#EEEEEE] text-[14px] text-[#777777]">
            아직 공개된 시험이 없습니다.
          </div>
        ) : (
          <div>
            {sorted.map((exam: any, idx: number) => {
              const st = statsMap[exam.id];
              const my = mySubMap[exam.id];
              const isHw = exam.type === "homework";

              return (
                <Link
                  key={exam.id}
                  href={`/archive/${exam.id}`}
                  className="grid grid-cols-1 md:grid-cols-[80px_1fr_180px_40px] gap-3 md:gap-5 items-center py-5 border-b border-[#EEEEEE] hover:bg-[#F7F7F8] px-2 transition-colors group"
                >
                  <span className="wk-display text-[13px] text-[#777777] wk-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 mb-1">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 ${
                          isHw ? "wk-chip-amber" : "bg-[#111113] text-white"
                        }`}
                      >
                        {isHw ? "과제" : "정규 시험"}
                      </span>
                      <span className="text-[12px] text-[#777777] wk-nums">
                        {new Date(exam.exam_date).toLocaleDateString("ko-KR")}
                      </span>
                    </div>
                    <h3 className="text-[18px] font-semibold text-[#111113] group-hover:translate-x-1 transition-transform truncate">
                      {exam.title}
                    </h3>
                  </div>

                  <div className="md:text-right wk-nums">
                    {my ? (
                      <div className="inline-flex items-center gap-2">
                        <span className="wk-display font-bold text-[17px] text-[#111113]">
                          {my.score}/{my.total_points}
                        </span>
                        {my.rank && (
                          <span className="text-[11px] font-semibold wk-chip-amber px-2 py-0.5">
                            {my.rank}위
                          </span>
                        )}
                      </div>
                    ) : st ? (
                      <span className="text-[12px] text-[#777777]">
                        {st.count}명 · 평균 {st.avg}점
                      </span>
                    ) : (
                      <span className="text-[12px] text-[#888888]">—</span>
                    )}
                  </div>

                  <ArrowUpRight className="hidden md:block w-4 h-4 text-[#777777] group-hover:text-[#111113] justify-self-end" strokeWidth={1.5} />
                </Link>
              );
            })}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
