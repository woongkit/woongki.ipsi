export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ChevronLeft, Pin } from "lucide-react";

export default async function NoticeDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createClient();

  const { data: notice } = await supabase
    .from("notices")
    .select("*")
    .eq("id", params.id)
    .single();

  if (!notice) notFound();

  return (
    <div className="min-h-screen flex flex-col y2k-bg">
      <SiteNav active="notice" />

      <main className="flex-1 max-w-3xl mx-auto w-full px-5 py-8">
        <Link
          href="/notice"
          className="inline-flex items-center gap-1 text-[13px] text-gray-400 hover:text-gray-500 transition-colors mb-8"
        >
          <ChevronLeft className="w-4 h-4" /> 공지사항 목록
        </Link>

        <article className="y2k-glass rounded-2xl p-6 sm:p-8">
          {notice.is_pinned && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-400 bg-violet-400/10 border border-violet-400/20 px-2.5 py-1 rounded-full mb-4">
              <Pin className="w-3 h-3" /> 고정 공지
            </span>
          )}
          <h1 className="text-[24px] font-black text-gray-900 leading-snug">
            {notice.title}
          </h1>
          <p className="text-[12px] text-gray-400 mt-2 mb-8">
            {new Date(notice.created_at).toLocaleDateString("ko-KR", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>

          <div className="text-[14px] text-gray-600 leading-relaxed whitespace-pre-wrap">
            {notice.content}
          </div>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
