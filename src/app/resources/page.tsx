export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { StudyHubTabs } from "@/components/StudyHubTabs";
import { ResourceList } from "./ResourceList";
import { normalizeClassName, WK_CLASS_IDS } from "@/lib/classes";

export default async function ResourcesPage({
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
    const { data: student } = await supabase
      .from("students")
      .select("class_name")
      .eq("id", studentId)
      .maybeSingle();
    if (student?.class_name) {
      myClass = normalizeClassName(student.class_name);
    }
  }

  const rawParam = sp?.class?.trim();
  const activeFilter =
    rawParam === "all"
      ? "all"
      : rawParam && WK_CLASS_IDS.includes(rawParam as (typeof WK_CLASS_IDS)[number])
        ? rawParam
        : myClass || "all";

  const { data: resources } = await supabase
    .from("resources")
    .select("*, resource_files(*)")
    .order("created_at", { ascending: false });

  const allResources = resources || [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const general = allResources.filter((r: any) => !r.target_class || r.target_class === "all");
  const classOnly =
    activeFilter === "all"
      ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
        allResources.filter((r: any) => r.target_class && r.target_class !== "all")
      : allResources.filter(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (r: any) => r.target_class && normalizeClassName(r.target_class) === activeFilter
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
      <SiteNav active="resources" />

      <main className="flex-1 jp-container py-10 sm:py-14 space-y-12">
        <section className="pb-6 border-b border-[#E4E4E7] space-y-4">
          <StudyHubTabs active="resources" classParam={activeFilter} />
          <div>
            <h1 className="text-[26px] sm:text-[32px] font-black tracking-[-0.03em] text-[#111113]">
              해설지 · 학습 자료실
            </h1>
            <p className="text-[14px] text-[#71717A] mt-1">
              회차별 정답·해설지 PDF와 수업 보충 자료를 바로 내려받으세요.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {filterChips.map((chip) => {
              const isSelected = activeFilter === chip.key;
              return (
                <Link
                  key={chip.key}
                  href={`/resources?class=${encodeURIComponent(chip.key)}`}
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

        {classOnly.length > 0 && (
          <section className="space-y-4">
            <p className="section-header">
              01 / {activeFilter === "all" ? "반별 전용 자료 (전체)" : `${activeFilter} 전용 자료`}
            </p>
            <ResourceList resources={classOnly} />
          </section>
        )}

        <section className="space-y-4">
          <p className="section-header">
            {classOnly.length > 0 ? "02" : "01"} / COMMON RESOURCES (전 반 공통)
          </p>
          {general.length === 0 ? (
            <div className="py-14 border-t border-b border-[#EEEEEE] text-[14px] text-[#777777]">
              등록된 공통 자료가 없습니다.
            </div>
          ) : (
            <ResourceList resources={general} />
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
