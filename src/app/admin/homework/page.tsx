export const dynamic = "force-dynamic";

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PlusCircle, FileText, BarChart2 } from "lucide-react";
import { HomeworkOrderList } from "./HomeworkOrderList";

export default async function AdminHomeworkPage() {
  const supabase = await createClient();
  const { data: homeworks } = await supabase
    .from("exams")
    .select("*")
    .eq("type", "homework")
    .order("sort_order", { ascending: true, nullsFirst: false })
    .order("exam_date", { ascending: false });

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">과제 관리</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/admin">
              <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">뒤로</Button>
            </Link>
            <Link href="/admin/homework/overview">
              <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">
                <BarChart2 className="w-4 h-4" /> 오버뷰
              </Button>
            </Link>
            <Link href="/admin/homework/answer-sheet">
              <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold">
                <FileText className="w-4 h-4" /> 통합 답지
              </Button>
            </Link>
            <Link href="/admin/homework/new">
              <Button size="sm" className="gap-1 bg-orange-600 hover:bg-orange-700 text-white font-semibold">
                <PlusCircle className="w-4 h-4" /> 새 과제
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-4">
        {(!homeworks || homeworks.length === 0) ? (
          <Card className="border-dashed border-slate-300 bg-white">
            <CardContent className="py-12 text-center text-slate-500 font-medium">
              <p>아직 등록된 과제가 없습니다.</p>
              <Link href="/admin/homework/new">
                <Button className="mt-4 bg-orange-600 hover:bg-orange-700 text-white font-semibold">
                  첫 과제 만들기
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <HomeworkOrderList homeworks={homeworks || []} />
        )}
      </main>
    </div>
  );
}
