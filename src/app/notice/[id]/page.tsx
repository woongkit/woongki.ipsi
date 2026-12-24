export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import Link from "next/link";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { AlertCircle, ChevronLeft, Pin } from "lucide-react";
import { normalizeClassName, WK_CLASS_IDS } from "@/lib/classes";
import {
  buildClassNoticeFollowupSummary,
  CLINIC_FEEDBACK_START_DATE,
  formatKoreanShortDate,
  parseFirstDayToIso,
  type ClassFollowupNoticeSummary,
  type DailyRecord,
} from "@/lib/wk-ops";

function renderContentWithLinks(content: string) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = content.split(urlRegex);
  return parts.map((part, idx) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noreferrer"
          className="text-[#111113] font-semibold underline underline-offset-4 hover:opacity-70 break-all"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function inferSingleClass(targetClass?: string | null, title?: string | null): string | null {
  if (targetClass && targetClass !== "all") {
    const norm = normalizeClassName(targetClass);
    if (WK_CLASS_IDS.includes(norm as (typeof WK_CLASS_IDS)[number])) return norm;
  }
  const t = title || "";
  const mentioned = WK_CLASS_IDS.filter((id) => t.includes(id));
  if (mentioned.length === 1) return mentioned[0];
  return null;
}

function getKstDateFromIso(isoStr: string): string {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "";
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

export default async function NoticeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const cookieStore = await cookies();
  const loggedStudentId = cookieStore.get("student_id")?.value || "";

  const { data: notice } = await supabase
    .from("notices")
    .select("*")
    .eq("id", id)
    .single();

  if (!notice) notFound();

  const noticeClass = inferSingleClass(notice.target_class, notice.title);
  const alreadyHasFollowupSection =
    (notice.content || "").includes("단어 재시험 · 클리닉 보완 대상자") ||
    (notice.content || "").includes("[단어 재시험");

  let liveFollowup: ClassFollowupNoticeSummary | null = null;
  if (noticeClass && !alreadyHasFollowupSection && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const adminDb = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );
    const createdKstDate = getKstDateFromIso(notice.created_at);
    // Prefer date mentioned in title (e.g. "12/22(화)"), fallback to notice created KST date
    const titleDateIso = parseFirstDayToIso(notice.title, createdKstDate) || createdKstDate;

    const [{ data: students }, { data: records }] = await Promise.all([
      adminDb.from("students").select("id, name, class_name"),
      adminDb
        .from("daily_records")
        .select("*")
        .gte("record_date", CLINIC_FEEDBACK_START_DATE)
        .eq("record_date", titleDateIso),
    ]);

    const nameMap: Record<string, string> = {};
    for (const s of students || []) nameMap[s.id] = s.name;

    const summary = buildClassNoticeFollowupSummary({
      className: noticeClass,
      records: (records as DailyRecord[]) || [],
      studentNameById: nameMap,
      targetDate: titleDateIso,
    });

    if (summary.totalCount > 0) {
      liveFollowup = summary;
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="notice" />

      <main className="flex-1 jp-container max-w-3xl py-10 sm:py-14 space-y-8">
        <Link
          href="/notice"
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#71717A] hover:text-[#111113] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> 공지사항 목록
        </Link>

        <article className="border-t-2 border-b border-[#111113] py-8 sm:py-10">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {notice.is_pinned && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-[#111113] px-2.5 py-0.5">
                <Pin className="w-3 h-3" /> 중요 공지
              </span>
            )}
            {noticeClass && (
              <span className="inline-flex items-center text-[11px] font-bold text-[#111113] bg-[#F4F4F5] border border-[#E4E4E7] px-2.5 py-0.5">
                {noticeClass}
              </span>
            )}
            <span className="text-[12px] text-[#71717A] tabular-nums ml-auto">
              {new Date(notice.created_at).toLocaleDateString("ko-KR", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </span>
          </div>

          <h1 className="text-[24px] sm:text-[30px] font-black text-[#111113] tracking-tight leading-snug pb-6 border-b border-[#EEEEEE]">
            {notice.title}
          </h1>

          <div className="pt-7 text-[15px] text-[#27272A] leading-[1.85] whitespace-pre-wrap break-words">
            {renderContentWithLinks(notice.content || "")}
          </div>

          {/* Live Synced Retest & Clinic Makeup List for this class & lesson date */}
          {liveFollowup && (
            <div className="mt-8 rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-800" />
                  <h2 className="text-[15px] font-black text-amber-950">
                    {noticeClass} 단어 재시험 · 클리닉 보완 대상자 안내
                  </h2>
                </div>
                {liveFollowup.recordDate && (
                  <span className="text-[11.5px] font-bold text-amber-800">
                    {formatKoreanShortDate(liveFollowup.recordDate)} 수업 기준 (실시간 연동)
                  </span>
                )}
              </div>

              <div className="space-y-2.5 text-[13.5px]">
                {liveFollowup.retest.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-black shrink-0">
                      단어 재시험
                    </span>
                    {liveFollowup.retest.map((item) => {
                      const isMe = item.studentId === loggedStudentId;
                      return (
                        <span
                          key={item.studentId}
                          className={`px-2.5 py-0.5 rounded-lg text-[12.5px] font-bold border ${
                            isMe
                              ? "bg-rose-600 text-white border-rose-600"
                              : "bg-white text-[#111113] border-amber-200"
                          }`}
                        >
                          {item.name}
                          {item.detail && item.detail !== "재시험 대상" ? ` (${item.detail})` : ""}
                          {isMe ? " ← 나" : ""}
                        </span>
                      );
                    })}
                  </div>
                )}

                {liveFollowup.clinicMakeup.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-amber-600 text-white text-[11px] font-black shrink-0">
                      클리닉 보완
                    </span>
                    {liveFollowup.clinicMakeup.map((item) => {
                      const isMe = item.studentId === loggedStudentId;
                      return (
                        <span
                          key={item.studentId}
                          className={`px-2.5 py-0.5 rounded-lg text-[12.5px] font-bold border ${
                            isMe
                              ? "bg-amber-600 text-white border-amber-600"
                              : "bg-white text-[#111113] border-amber-200"
                          }`}
                        >
                          {item.name} ({item.detail}){isMe ? " ← 나" : ""}
                        </span>
                      );
                    })}
                  </div>
                )}

                {liveFollowup.vocabSkipped.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-indigo-600 text-white text-[11px] font-black shrink-0">
                      단어 누적 응시
                    </span>
                    {liveFollowup.vocabSkipped.map((item) => {
                      const isMe = item.studentId === loggedStudentId;
                      return (
                        <span
                          key={item.studentId}
                          className={`px-2.5 py-0.5 rounded-lg text-[12.5px] font-bold border ${
                            isMe
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white text-[#111113] border-amber-200"
                          }`}
                        >
                          {item.name}{isMe ? " ← 나" : ""}
                        </span>
                      );
                    })}
                  </div>
                )}

                {liveFollowup.absent.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-sky-600 text-white text-[11px] font-black shrink-0">
                      결석 보강(복습영상)
                    </span>
                    {liveFollowup.absent.map((item) => {
                      const isMe = item.studentId === loggedStudentId;
                      return (
                        <span
                          key={item.studentId}
                          className={`px-2.5 py-0.5 rounded-lg text-[12.5px] font-bold border ${
                            isMe
                              ? "bg-sky-600 text-white border-sky-600"
                              : "bg-white text-[#111113] border-amber-200"
                          }`}
                        >
                          {item.name}{isMe ? " ← 나" : ""}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
