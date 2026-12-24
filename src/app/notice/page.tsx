export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { StudyHubTabs } from "@/components/StudyHubTabs";
import { ArrowUpRight } from "lucide-react";
import { normalizeClassName, WK_CLASS_IDS } from "@/lib/classes";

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
  // True general notice (no specific class) is visible in every class filter
  return true;
}

export default async function NoticePage({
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

  const { data: notices } = await supabase
    .from("notices")
    .select("id, title, target_class, is_pinned, created_at")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  const filtered = (notices || []).filter((n) =>
    matchesClass(n.target_class, n.title, activeFilter)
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
      <SiteNav active="notice" />

      <main className="flex-1 jp-container py-10 sm:py-14 space-y-8">
        <section className="pb-6 border-b border-[#E4E4E7] space-y-4">
          <StudyHubTabs active="notice" classParam={activeFilter} />
          <div>
            <h1 className="text-[26px] sm:text-[32px] font-black tracking-[-0.03em] text-[#111113]">
              과제 · 공지사항
            </h1>
            <p className="text-[14px] text-[#71717A] mt-1">
              수업 과제 공지, 해설지 안내 및 반별 주요 일정을 확인하세요.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {filterChips.map((chip) => {
              const isSelected = activeFilter === chip.key;
              return (
                <Link
                  key={chip.key}
                  href={`/notice?class=${encodeURIComponent(chip.key)}`}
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
            선택한 반에 해당하는 공지사항이 없습니다.
          </div>
        ) : (
          <div>
            {filtered.map((notice) => {
              const clsBadge = getDisplayClass(notice.target_class, notice.title);
              return (
                <Link
                  key={notice.id}
                  href={`/notice/${notice.id}`}
                  className="grid grid-cols-1 sm:grid-cols-[210px_1fr_32px] gap-2 sm:gap-5 items-baseline py-5 border-b border-[#EEEEEE] hover:bg-[#F7F7F8] px-2 transition-colors group"
                >
                  <div className="flex items-center gap-2 wk-nums flex-wrap">
                    {notice.is_pinned && (
                      <span className="px-2 py-0.5 bg-[#111113] text-white text-[10px] font-bold">
                        중요
                      </span>
                    )}
                    <span className="px-2 py-0.5 bg-[#F4F4F5] text-[#52525B] text-[11px] font-bold">
                      {clsBadge}
                    </span>
                    <span className="wk-display text-[13px] text-[#777777]">
                      {new Date(notice.created_at).toLocaleDateString("ko-KR")}
                    </span>
                  </div>
                  <span className="text-[17px] sm:text-[19px] font-semibold text-[#111113] group-hover:translate-x-1 transition-transform">
                    {notice.title}
                  </span>
                  <ArrowUpRight
                    className="hidden sm:block w-4 h-4 text-[#777777] group-hover:text-[#111113] justify-self-end"
                    strokeWidth={1.5}
                  />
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
