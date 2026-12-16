export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { ArrowUpRight } from "lucide-react";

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

export default async function LecturePage() {
  const supabase = await createClient();
  const { data: lectures } = await supabase
    .from("lectures")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111113] selection:bg-[#111113] selection:text-white">
      <SiteNav active="lecture" />

      <main className="flex-1 jp-container py-12 sm:py-16 space-y-12">
        <section className="pb-8 border-b border-[#DDDDDD]">
          <p className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">VIDEO ARCHIVE</p>
          <h1 className="mt-2 jp-display-title">LECTURES</h1>
          <p className="text-[15px] text-[#777777] mt-3">
            수업 복습 영상, 결석 보강 강의 및 연계 과제 안내
          </p>
        </section>

        {!lectures || lectures.length === 0 ? (
          <div className="py-16 border-b border-[#EEEEEE] text-[14px] text-[#777777]">
            아직 등록된 강의가 없습니다.
          </div>
        ) : (
          <div className="divide-y divide-[#DDDDDD]">
            {lectures.map((lec: any, idx: number) => {
              const embedUrl = lec.video_url ? getEmbedUrl(lec.video_url) : null;
              return (
                <article key={lec.id} className="py-10 first:pt-0 grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6">
                  <div className="space-y-1 wk-nums">
                    <div className="wk-display text-[15px] text-[#111113]">
                      {String(idx + 1).padStart(2, "0")}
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
                      <h2 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#111113]">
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
