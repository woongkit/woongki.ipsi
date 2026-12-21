export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ChevronLeft, Pin } from "lucide-react";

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

export default async function NoticeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: notice } = await supabase
    .from("notices")
    .select("*")
    .eq("id", id)
    .single();

  if (!notice) notFound();

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="notice" />

      <main className="flex-1 jp-container max-w-3xl py-10 sm:py-14">
        <Link
          href="/notice"
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#71717A] hover:text-[#111113] transition-colors mb-8"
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
            {notice.target_class && notice.target_class !== "all" && (
              <span className="inline-flex items-center text-[11px] font-bold text-[#111113] bg-[#F4F4F5] border border-[#E4E4E7] px-2.5 py-0.5">
                {notice.target_class}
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
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
