export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ArrowUpRight } from "lucide-react";

export default async function NoticePage() {
  const supabase = await createClient();

  const { data: notices } = await supabase
    .from("notices")
    .select("id, title, is_pinned, created_at")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="notice" />

      <main className="flex-1 jp-container py-12 sm:py-16 space-y-10">
        <section className="pb-8 border-b border-[#DDDDDD]">
          <p className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">COMMUNICATION</p>
          <h1 className="mt-2 jp-display-title">NOTICES</h1>
          <p className="text-[15px] text-[#777777] mt-3">수업 및 시험 주요 공지사항과 일정 안내</p>
        </section>

        {!notices || notices.length === 0 ? (
          <div className="py-16 border-b border-[#EEEEEE] text-[14px] text-[#777777]">
            등록된 공지사항이 없습니다.
          </div>
        ) : (
          <div>
            {notices.map((notice: any) => (
              <Link
                key={notice.id}
                href={`/notice/${notice.id}`}
                className="grid grid-cols-1 sm:grid-cols-[180px_1fr_32px] gap-2 sm:gap-5 items-baseline py-5 border-b border-[#EEEEEE] hover:bg-[#F7F7F8] px-2 transition-colors group"
              >
                <div className="flex items-center gap-2.5 wk-nums">
                  {notice.is_pinned && (
                    <span className="px-2 py-0.5 bg-[#111113] text-white text-[10px] font-medium">
                      중요
                    </span>
                  )}
                  <span className="wk-display text-[13px] text-[#777777]">
                    {new Date(notice.created_at).toLocaleDateString("ko-KR")}
                  </span>
                </div>
                <span className="text-[18px] sm:text-[20px] font-semibold text-[#111113] group-hover:translate-x-1 transition-transform">
                  {notice.title}
                </span>
                <ArrowUpRight className="hidden sm:block w-4 h-4 text-[#777777] group-hover:text-[#111113] justify-self-end" strokeWidth={1.5} />
              </Link>
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
