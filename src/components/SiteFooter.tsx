import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="w-full bg-[#111113] text-white pt-24 sm:pt-36 pb-14 mt-20">
      <div className="jp-container">
        {/* Editorial Letter Row (1:1 Juice AI) */}
        <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-10 lg:gap-24 pb-10 border-b border-[#444444]">
          <div>
            <div className="wk-display text-[16px] font-bold text-[#777777]">WK ENGLISH</div>
            <div className="mt-5 text-[16px] leading-[24px] text-white">
              입시는이쌤 김웅기T
              <br />
              고등부 영어 학습 포털
            </div>
          </div>

          <div>
            <h2 className="text-[32px] sm:text-[46px] leading-[1.12] font-bold tracking-[-0.035em] text-white">
              정확한 학습 습관이
              <br />
              실전 성적을 만든다.
            </h2>
            <div className="mt-7 max-w-[700px] text-[15px] sm:text-[16px] leading-[25px] text-[#888888] space-y-4">
              <p>
                안녕하세요, 김웅기T입니다. 매주 수업·단어·클리닉·정규 테스트의 빈틈을 놓치지 않고
                정리하는 과정이 결국 흔들리지 않는 영어 실력을 만듭니다.
              </p>
              <p>
                실시간 채점 결과와 오답 아카이브, 반별 복습 영상을 통해 스스로 약점을 점검하고
                완성도를 높여가세요.
              </p>
            </div>
          </div>
        </div>

        {/* Giant Architectural Footer Wordmark (1:1 Juice AI) */}
        <div
          className="mt-20 sm:mt-36 flex items-center gap-4 sm:gap-6 overflow-hidden"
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
        <div className="mt-12 sm:mt-16 border-t border-[#555555] pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[14px]">
          <div className="text-white">WK ENGLISH · 김웅기 영어 · © 2026</div>
          <div className="flex items-center gap-6 flex-wrap">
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
