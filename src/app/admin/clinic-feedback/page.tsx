export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Stethoscope, ChevronRight } from "lucide-react";
import type { Exam } from "@/types";

export default async function ClinicFeedbackPage() {
  const supabase = await createClient();
  const { data: exams } = await supabase
    .from("exams")
    .select("*")
    .neq("type", "homework")
    .order("exam_date", { ascending: false });

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-teal-600" />
            <h1 className="text-xl font-bold text-slate-900">클리닉 피드백</h1>
          </div>
          <Link href="/admin">
            <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">뒤로</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-sm text-slate-600 font-medium mb-6">
          시험을 선택하면 학생별 클리닉 피드백 메시지를 자동 생성합니다. 복사하여 학부모에게 전달하세요.
        </p>

        {(!exams || exams.length === 0) ? (
          <div className="text-center py-16 text-slate-500 font-medium">시험이 없습니다.</div>
        ) : (
          <div className="space-y-3">
            {exams.map((exam: Exam) => (
              <Link key={exam.id} href={`/admin/clinic-feedback/${exam.id}`}>
                <div className="bg-white rounded-xl border border-slate-200 px-5 py-4 flex items-center justify-between hover:shadow-md transition-shadow cursor-pointer">
                  <div>
                    <p className="font-bold text-slate-900">{exam.title}</p>
                    <p className="text-sm text-slate-600 font-medium mt-0.5">
                      {new Date(exam.exam_date).toLocaleDateString("ko-KR", {
                        year: "numeric", month: "long", day: "numeric",
                      })}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
