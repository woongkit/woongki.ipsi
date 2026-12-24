import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="w-full bg-white border-t border-[#E4E4E7] text-[#52525B] pt-7 pb-24 md:pb-8 mt-10 print:hidden">
      <div className="jp-container flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[13px]">
        <div className="font-bold text-[#111113]">
          WOONGKEY ENGLISH{" "}
          <span className="font-normal text-[#71717A]">· 입시는이쌤 김웅기 영어</span>
        </div>
        <div className="flex items-center gap-4 sm:gap-5 flex-wrap text-[12.5px] font-semibold">
          <Link href="/omr" className="text-[#52525B] hover:text-[#111113] transition-colors">
            실시간 OMR
          </Link>
          <Link
            href="/vocab-check"
            className="text-[#52525B] hover:text-[#111113] transition-colors"
          >
            단어 오답 QR
          </Link>
          <Link href="/guide" className="text-[#52525B] hover:text-[#111113] transition-colors">
            이용 안내
          </Link>
          <Link
            href="/admin/login"
            className="text-[#71717A] hover:text-[#111113] transition-colors"
          >
            선생님 콘솔
          </Link>
        </div>
      </div>
    </footer>
  );
}
