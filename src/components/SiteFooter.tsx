import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="w-full bg-[#111113] text-white pt-16 sm:pt-20 pb-12 mt-20">
      <div className="jp-container">
        {/* Giant Architectural Footer Wordmark */}
        <div
          className="flex items-center gap-4 sm:gap-6 overflow-hidden"
          aria-hidden="true"
        >
          <div className="inline-flex items-center shrink-0">
            <span className="w-[4px] h-[34px] sm:h-[52px] bg-white inline-block" />
            <span className="px-2.5 sm:px-3 h-[34px] sm:h-[52px] inline-flex items-center justify-center bg-[#111113] text-white wk-display text-[20px] sm:text-[30px] font-bold tracking-[-1px]">
              WK
            </span>
            <span className="w-[4px] h-[34px] sm:h-[52px] bg-white inline-block" />
          </div>
          <div className="jp-footer-giant">ENGLISH</div>
        </div>

        {/* Footer Bottom Bar */}
        <div className="mt-10 sm:mt-14 border-t border-[#444444] pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[14px]">
          <div className="text-white">WK ENGLISH · 김웅기 영어 · © 2026</div>
          <div className="flex items-center gap-6 flex-wrap">
            <Link
              href="/guide"
              className="text-[#888888] hover:text-white pb-[3px] border-b border-[#555555] hover:border-white transition-colors"
            >
              사용법 안내
            </Link>
            <Link
              href="/admin/login"
              className="text-[#888888] hover:text-white pb-[3px] border-b border-[#555555] hover:border-white transition-colors"
            >
              선생님 콘솔
            </Link>
            <Link
              href="/resources"
              className="text-[#888888] hover:text-white pb-[3px] border-b border-[#555555] hover:border-white transition-colors"
            >
              자료실
            </Link>
            <Link
              href="/archive"
              className="text-[#888888] hover:text-white pb-[3px] border-b border-[#555555] hover:border-white transition-colors"
            >
              시험 아카이브
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
