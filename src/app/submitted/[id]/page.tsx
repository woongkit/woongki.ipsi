export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Clock } from "lucide-react";

export default async function SubmittedPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: submission } = await supabase
    .from("submissions")
    .select("*, exams(title, exam_date, is_published)")
    .eq("id", id)
    .single();

  if (!submission) notFound();

  const exam = submission.exams as any;
  const myResultUrl = `/my-result/${id}`;

  if (exam?.is_published) {
    return (
      <div className="min-h-screen y2k-bg flex items-center justify-center px-4 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-pink-500/10 blur-[120px]" />
          <div className="absolute bottom-[-20%] right-[-10%] w-[400px] h-[400px] rounded-full bg-violet-500/10 blur-[100px]" />
        </div>
        <div className="w-full max-w-sm relative z-10">
          <div className="y2k-gradient-border-2xl y2k-glow">
            <div className="bg-white rounded-[calc(1.25rem-1px)] p-8 text-center space-y-4">
              <CheckCircle2 className="w-14 h-14 mx-auto text-green-400" />
              <h1 className="text-[20px] font-black text-gray-900">결과가 공개됐어요!</h1>
              <p className="text-[13px] text-gray-400">{exam?.title}</p>
              <Link href={myResultUrl}>
                <button className="w-full y2k-btn py-3 text-[14px] mt-2">
                  내 결과 보기 →
                </button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen y2k-bg flex items-center justify-center px-4 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-violet-500/10 blur-[120px]" />
        <div className="absolute bottom-[-20%] left-[-10%] w-[400px] h-[400px] rounded-full bg-cyan-500/8 blur-[100px]" />
      </div>
      <div className="w-full max-w-sm relative z-10 space-y-4">
        <div className="y2k-gradient-border-2xl y2k-glow">
          <div className="bg-white rounded-[calc(1.25rem-1px)] p-8 text-center space-y-3">
            <CheckCircle2 className="w-14 h-14 mx-auto text-green-400" />
            <h1 className="text-[20px] font-black text-gray-900">답안 제출 완료!</h1>
            <p className="text-[13px] text-gray-500">
              <span className="font-bold text-gray-700">{submission.student_name}</span>님의 답안이 제출됐습니다.
            </p>
            <p className="text-[12px] text-gray-400">{exam?.title}</p>
          </div>
        </div>

        {/* 대기 안내 */}
        <div className="y2k-glass rounded-2xl p-4 text-center">
          <Clock className="w-5 h-5 text-amber-400 mx-auto mb-2" />
          <p className="text-[13px] font-bold text-amber-400">결과 대기 중</p>
          <p className="text-[12px] text-gray-400 mt-1">
            모든 학생 응시 후 선생님이 결과를 공개하면 확인할 수 있습니다.
          </p>
        </div>

        <Link href="/">
          <button className="w-full text-[13px] text-gray-400 hover:text-gray-500 border border-gray-200 hover:border-gray-300 rounded-full py-2.5 transition-colors">
            홈으로
          </button>
        </Link>
      </div>
    </div>
  );
}
