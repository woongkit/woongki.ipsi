export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusCircle, QrCode, Edit, BarChart3 } from "lucide-react";
import type { Exam } from "@/types";
import { ExamToggleButtons } from "./ExamToggleButtons";

export default async function ExamsPage() {
  const supabase = await createClient();
  const { data: exams } = await supabase
    .from("exams")
    .select("*")
    .order("exam_date", { ascending: false });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-800">시험 관리</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/admin">
              <Button variant="outline" size="sm">뒤로</Button>
            </Link>
            <Link href="/admin/exams/new">
              <Button size="sm" className="gap-1 bg-blue-600 hover:bg-blue-700 text-white">
                <PlusCircle className="w-4 h-4" /> 새 시험
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-4">
        {(!exams || exams.length === 0) ? (
          <Card className="border-dashed bg-white border-slate-300">
            <CardContent className="py-12 text-center text-slate-500">
              <p className="font-medium">아직 등록된 시험이 없습니다.</p>
              <Link href="/admin/exams/new">
                <Button className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold">
                  첫 시험 만들기
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          exams.map((exam: Exam) => (
            <Card key={exam.id} className="bg-white border border-slate-200 rounded-2xl hover:shadow-md transition-shadow">
              <CardHeader className="p-5 pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base font-bold text-slate-900">{exam.title}</CardTitle>
                    <p className="text-xs text-slate-500 mt-1 font-medium">
                      {new Date(exam.exam_date).toLocaleDateString("ko-KR", {
                        year: "numeric", month: "long", day: "numeric"
                      })}
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    {exam.is_active && (
                      <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">응시 중</Badge>
                    )}
                    {exam.is_published && (
                      <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">결과 공개</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-5 pt-2">
                <div className="flex flex-wrap gap-2">
                  <Link href={`/admin/exams/${exam.id}`}>
                    <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-700 hover:bg-slate-50 font-medium">
                      <Edit className="w-3.5 h-3.5 text-indigo-600" /> 문제 편집
                    </Button>
                  </Link>
                  <Link href={`/admin/exams/${exam.id}/qr`}>
                    <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-700 hover:bg-slate-50 font-medium">
                      <QrCode className="w-3.5 h-3.5 text-slate-600" /> QR코드
                    </Button>
                  </Link>
                  <Link href={`/admin/results/${exam.id}`}>
                    <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-700 hover:bg-slate-50 font-medium">
                      <BarChart3 className="w-3.5 h-3.5 text-purple-600" /> 결과 보기
                    </Button>
                  </Link>
                  <ExamToggleButtons exam={exam} />
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </main>
    </div>
  );
}
