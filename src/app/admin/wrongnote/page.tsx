export const dynamic = "force-dynamic";

import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { WrongNoteClient } from "./WrongNoteClient";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export default async function WrongNotePage() {
  const db = adminClient();

  const [{ data: students }, { data: regularExams }, { data: homeworkExams }] =
    await Promise.all([
      db
        .from("students")
        .select("id, name, class_name")
        .order("class_name", { ascending: true })
        .order("name", { ascending: true }),
      db
        .from("exams")
        .select("id, title, type, exam_date")
        .eq("is_published", true)
        .neq("type", "homework")
        .order("exam_date", { ascending: false }),
      db
        .from("exams")
        .select("id, title, type, exam_date, questions(question_number)")
        .eq("type", "homework")
        .eq("is_published", true),
    ]);

  // 과제는 min question_number 기준으로 정렬
  const sortedHomework = (homeworkExams || [])
    .map((exam: any) => {
      const nums = (exam.questions || [])
        .map((q: any) => q.question_number)
        .filter((n: any) => n != null);
      const minNum = nums.length > 0 ? Math.min(...nums) : Infinity;
      return { ...exam, _minQuestionNumber: minNum };
    })
    .sort((a: any, b: any) => a._minQuestionNumber - b._minQuestionNumber);

  const exams = [
    ...(regularExams || []).map((e: any) => ({
      id: e.id,
      title: e.title,
      type: e.type,
      exam_date: e.exam_date,
    })),
    ...sortedHomework.map((e: any) => ({
      id: e.id,
      title: e.title,
      type: e.type,
      exam_date: e.exam_date,
    })),
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-red-600" />
            <h1 className="text-xl font-bold text-gray-800">오답 노트</h1>
          </div>
          <Link href="/admin">
            <Button variant="outline" size="sm">뒤로</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <WrongNoteClient students={students || []} exams={exams} />
      </main>
    </div>
  );
}
