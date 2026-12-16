import { GuideCard } from "./GuideCard";
import Link from "next/link";

export default function GuidePage() {
  return (
    <div className="min-h-screen bg-gray-100 flex flex-col items-center py-10 px-4">
      <div className="w-full max-w-[540px] mb-2 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-700">사용 매뉴얼</h1>
          <p className="text-xs text-gray-400 mt-0.5">카드를 PNG로 저장해 카톡방에 공유하세요</p>
        </div>
        <Link
          href="/"
          className="text-sm text-gray-400 hover:text-gray-600 border border-gray-200 rounded-lg px-3 py-1.5 bg-white"
        >
          홈으로
        </Link>
      </div>
      <GuideCard />
    </div>
  );
}
