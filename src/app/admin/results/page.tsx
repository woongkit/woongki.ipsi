export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart3 } from "lucide-react";
import type { Exam } from "@/types";

export default async function ResultsPage() {
  const supabase = await createClient();
  const { data: exams } = await supabase
    .from("exams")
    .select("*")
    .order("exam_date", { ascending: false });

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-purple-600" />
            <h1 className="text-xl font-bold text-slate-900">결과 조회</h1>
          </div>
          <Link href="/admin">
            <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">뒤로</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-4">
        {(!exams || exams.length === 0) ? (
          <div className="text-center py-16 text-slate-500 font-medium">
            <p>아직 시험이 없습니다.</p>
          </div>
        ) : (
          exams.map((exam: Exam) => (
            <Card key={exam.id} className="bg-white border-slate-200 hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base font-bold text-slate-900">{exam.title}</CardTitle>
                    <p className="text-sm text-slate-600 font-medium mt-1">
                      {new Date(exam.exam_date).toLocaleDateString("ko-KR", {
                        year: "numeric", month: "long", day: "numeric"
                      })}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {exam.is_active && <Badge className="bg-emerald-600 text-white font-bold text-xs">응시 중</Badge>}
                    {exam.is_published && <Badge className="bg-blue-600 text-white font-bold text-xs">공개됨</Badge>}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Link href={`/admin/results/${exam.id}`}>
                  <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-800 hover:bg-slate-100 font-semibold">
                    <BarChart3 className="w-3 h-3" /> 상세 결과 보기
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))
        )}
      </main>
    </div>
  );
}
