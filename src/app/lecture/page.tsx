export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { StudyHubTabs } from "@/components/StudyHubTabs";
import { ArrowUpRight } from "lucide-react";
import { normalizeClassName, WK_CLASS_IDS } from "@/lib/classes";

function getEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtube.com") && u.searchParams.get("v")) {
      return `https://www.youtube.com/embed/${u.searchParams.get("v")}`;
    }
    if (u.hostname === "youtu.be") {
      return `https://www.youtube.com/embed${u.pathname}`;
    }
  } catch {}
  return null;
}

function getDisplayClass(targetClass?: string | null, title?: string | null): string {
  if (targetClass && targetClass !== "all") return normalizeClassName(targetClass);
  const t = title || "";
  const mentioned = WK_CLASS_IDS.filter((id) => t.includes(id));
  if (mentioned.length === 1) return mentioned[0];
  return "전체";
}

function matchesClass(
  targetClass: string | null | undefined,
  title: string | null | undefined,
  filterClass: string
): boolean {
  if (filterClass === "all") return true;
  if (targetClass && targetClass !== "all") {
    return normalizeClassName(targetClass) === filterClass;
  }
  const t = title || "";
  const mentioned = WK_CLASS_IDS.filter((id) => t.includes(id));
  if (mentioned.length > 0) {
    return mentioned.includes(filterClass as (typeof WK_CLASS_IDS)[number]);
  }
  return true;
}

export default async function LecturePage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const cookieStore = await cookies();
  const studentId = cookieStore.get("student_id")?.value;
  const isAdmin =
    cookieStore.get("admin_auth")?.value === "1" || studentId === "__admin__";

  let myClass = "";
  if (studentId && !isAdmin) {
    const { data: stu } = await supabase
      .from("students")
      .select("class_name")
      .eq("id", studentId)
      .maybeSingle();
    if (stu?.class_name) {
      myClass = normalizeClassName(stu.class_name);
    }
  }

  const rawParam = sp?.class?.trim();
  const activeFilter =
    rawParam === "all"
      ? "all"
      : rawParam && WK_CLASS_IDS.includes(rawParam as (typeof WK_CLASS_IDS)[number])
        ? rawParam
        : myClass || "all";

  const { data: lectures } = await supabase
    .from("lectures")
    .select("*")
    .order("created_at", { ascending: false });

  const filtered = (lectures || []).filter((lec) =>
    matchesClass(lec.target_class, lec.title, activeFilter)
  );

  const filterChips = [
    ...(myClass ? [{ key: myClass, label: `내 반 (${myClass})` }] : []),
    { key: "all", label: "전체" },
    ...WK_CLASS_IDS.filter((id) => id !== myClass).map((id) => ({
      key: id,
      label: id,
    })),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="lecture" />

      <main className="flex-1 jp-container py-10 sm:py-14 space-y-10">
        <section className="pb-6 border-b border-[#E4E4E7] space-y-4">
          <StudyHubTabs active="lecture" classParam={activeFilter} />
          <div>
            <h1 className="text-[26px] sm:text-[32px] font-black tracking-[-0.03em] text-[#111113]">
              수업 복습 영상
            </h1>
            <p className="text-[14px] text-[#71717A] mt-1">
              결석 보강 및 수업 핵심 복습 영상을 언제든 다시 시청하세요.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {filterChips.map((chip) => {
              const isSelected = activeFilter === chip.key;
              return (
                <Link
                  key={chip.key}
                  href={`/lecture?class=${encodeURIComponent(chip.key)}`}
                  className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-bold transition-colors ${
                    isSelected
                      ? "bg-[#111113] text-white"
                      : "bg-[#F4F4F5] text-[#52525B] hover:text-[#111113]"
                  }`}
                >
                  {chip.label}
                </Link>
              );
            })}
          </div>
        </section>

        {filtered.length === 0 ? (
          <div className="py-16 border-b border-[#EEEEEE] text-[14px] text-[#777777]">
            선택한 반에 등록된 복습 영상이 없습니다.
          </div>
        ) : (
          <div className="divide-y divide-[#DDDDDD]">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {filtered.map((lec: any, idx: number) => {
              const embedUrl = lec.video_url ? getEmbedUrl(lec.video_url) : null;
              const clsBadge = getDisplayClass(lec.target_class, lec.title);
              return (
                <article
                  key={lec.id}
                  className="py-10 first:pt-0 grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6"
                >
                  <div className="space-y-2 wk-nums">
                    <div className="flex items-center gap-2">
                      <span className="wk-display text-[15px] text-[#111113]">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="px-2 py-0.5 bg-[#F4F4F5] text-[#3F3F46] text-[11px] font-bold rounded">
                        {clsBadge}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#777777]">
                      {new Date(lec.created_at).toLocaleDateString("ko-KR")}
                    </div>
                  </div>

                  <div className="space-y-5">
                    {embedUrl && (
                      <div className="relative w-full aspect-video bg-[#111113]">
                        <iframe
                          src={embedUrl}
                          title={lec.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="absolute inset-0 w-full h-full"
                        />
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-4">
                      <h2 className="text-[20px] sm:text-[24px] font-bold tracking-[-0.02em] text-[#111113]">
                        {lec.title}
                      </h2>
                      {lec.video_url && !embedUrl && (
                        <a
                          href={lec.video_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111113] text-white text-[13px] shrink-0"
                        >
                          <span>영상 보기</span>
                          <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </a>
                      )}
                    </div>

                    {lec.description && (
                      <p className="text-[14.5px] text-[#333333] leading-relaxed whitespace-pre-wrap">
                        {lec.description}
                      </p>
                    )}

                    {lec.assignment && (
                      <div className="bg-[#111113] text-white p-5 space-y-1.5">
                        <p className="text-[11px] tracking-[0.08em] uppercase text-white/60">
                          ASSIGNMENT / 연계 과제
                        </p>
                        <p className="text-[14px] leading-relaxed whitespace-pre-wrap">
                          {lec.assignment}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
