export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ResourceList } from "./ResourceList";
import { normalizeClassName } from "@/lib/classes";

export default async function ResourcesPage() {
  const supabase = await createClient();
  const cookieStore = await cookies();
  const studentId = cookieStore.get("student_id")?.value;
  const isAdmin =
    cookieStore.get("admin_auth")?.value === "1" || studentId === "__admin__";

  let myClass = "";
  if (studentId && studentId !== "__admin__") {
    const { data: student } = await supabase
      .from("students")
      .select("class_name")
      .eq("id", studentId)
      .single();
    if (student?.class_name) {
      myClass = normalizeClassName(student.class_name);
    }
  }

  const { data: resources } = await supabase
    .from("resources")
    .select("*, resource_files(*)")
    .order("created_at", { ascending: false });

  const allResources = resources || [];
  const general = allResources.filter(
    (r: any) => !r.target_class || r.target_class === "all"
  );
  const classOnly = isAdmin
    ? allResources.filter((r: any) => r.target_class && r.target_class !== "all")
    : myClass
    ? allResources.filter((r: any) => r.target_class === myClass)
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="resources" />

      <main className="flex-1 jp-container py-12 sm:py-16 space-y-14">
        <section className="pb-8 border-b border-[#DDDDDD]">
          <p className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
            ARCHIVE &amp; DOWNLOADS
          </p>
          <h1 className="mt-2 jp-display-title">RESOURCES</h1>
          <p className="text-[15px] text-[#777777] mt-3">
            수업 학습 자료 · 손필기 분석본 · 추가 보충 파일 다운로드
          </p>
        </section>

        {classOnly.length > 0 && (
          <section className="space-y-4">
            <p className="section-header">
              01 / {isAdmin ? "반별 전용 자료 (전체)" : `${myClass} 전용 자료`}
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
