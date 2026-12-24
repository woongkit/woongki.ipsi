import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="w-full bg-[#111113] text-white pt-16 sm:pt-20 pb-24 md:pb-12 mt-20 print:hidden">
      <div className="jp-container">
        {/* Giant Architectural Footer Wordmark */}
        <div className="w-full" aria-hidden="true">
          <div className="jp-footer-giant">
            WOONGKEY
            <br />
            ENGLISH
          </div>
        </div>

        {/* Footer Bottom Bar */}
        <div className="mt-10 sm:mt-14 border-t border-[#444444] pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[14px]">
          <div className="text-white">WOONGKEY ENGLISH · 김웅기 영어 · © 2026</div>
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
              href="/omr"
              className="text-[#888888] hover:text-white pb-[3px] border-b border-[#555555] hover:border-white transition-colors"
            >
              실시간 OMR
            </Link>
            <Link
              href="/vocab-check"
              className="text-[#888888] hover:text-white pb-[3px] border-b border-[#555555] hover:border-white transition-colors"
            >
              단어 오답 입력
            </Link>
            <Link
              href="/resources"
              className="text-[#888888] hover:text-white pb-[3px] border-b border-[#555555] hover:border-white transition-colors"
            >
              자료실
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
