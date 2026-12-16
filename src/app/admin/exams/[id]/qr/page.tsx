export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { QRCodeDisplay } from "./QRCodeDisplay";
import { PrintButton } from "./PrintButton";

export default async function QRPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: exam } = await supabase
    .from("exams")
    .select("*")
    .eq("id", id)
    .single();

  if (!exam) notFound();

  const examDate = new Date(exam.exam_date).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { margin: 0; }
          .print-area {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 20px;
          }
        }
      `}</style>

      <div className="min-h-screen bg-slate-50">
        {/* 헤더 - 인쇄 시 숨김 */}
        <header className="bg-white shadow-sm border-b border-slate-200 no-print">
          <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
            <h1 className="text-xl font-bold text-slate-900">QR코드</h1>
            <Link href={`/admin/exams/${id}`}>
              <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">뒤로</Button>
            </Link>
          </div>
        </header>

        <main className="max-w-2xl mx-auto px-4 py-8 print-area">
          {/* 인쇄 레이아웃 */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 flex flex-col items-center gap-4">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-1">시험 응시 QR</p>
              <h2 className="text-xl font-black text-slate-900">{exam.title}</h2>
              <p className="text-sm text-slate-600 font-medium mt-1">{examDate}</p>
            </div>

            <QRCodeDisplay examId={id} />

            <p className="text-xs text-slate-500 font-medium text-center">
              QR코드를 스캔하면 시험 응시 페이지로 이동합니다
            </p>
          </div>

          {/* 인쇄 버튼 - 인쇄 시 숨김 */}
          <div className="mt-6 no-print">
            <PrintButton />
          </div>
        </main>
      </div>
    </>
  );
}
