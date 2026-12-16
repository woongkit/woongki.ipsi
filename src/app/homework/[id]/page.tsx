export const dynamic = "force-dynamic";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import type { Question } from "@/types";
import { HomeworkForm } from "./HomeworkForm";

export default async function HomeworkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cookieStore = await cookies();
  const studentId = cookieStore.get("student_id")?.value;

  const supabase = await createClient();

  let loggedInStudent: { id: string; name: string; student_code: string } | null = null;
  if (studentId) {
    const { data } = await supabase
      .from("students")
      .select("id, name, student_code")
      .eq("id", studentId)
      .single();
    loggedInStudent = data;
  }

  const { data: exam } = await supabase
    .from("exams")
    .select("*")
    .eq("id", id)
    .eq("type", "homework")
    .single();

  if (!exam) notFound();

  const { data: questions } = await supabase
    .from("questions")
    .select("*, vocabulary_items(*)")
    .eq("exam_id", id)
    .order("question_number", { ascending: true });

  return (
    <div className="min-h-screen y2k-bg">
      <header className="sticky top-0 z-20 bg-gray-50/80 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-2xl mx-auto px-4 h-[56px] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[15px] font-black text-gray-900 truncate">{exam.title}</p>
            <p className="text-[11px] text-gray-400">
              {exam.exam_date && new Date(exam.exam_date).toLocaleDateString("ko-KR")} · {(questions || []).length}문제 · 과제
            </p>
          </div>
          <span className="text-[11px] font-black bg-gradient-to-r from-orange-500 to-amber-500 text-gray-900 px-2.5 py-1 rounded-full flex-shrink-0">
            과제
          </span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {!exam.is_active ? (
          <div className="y2k-glass rounded-2xl p-10 text-center mt-8">
            <p className="text-[18px] font-bold text-gray-600">현재 제출할 수 없는 과제입니다.</p>
            <p className="text-[13px] text-gray-400 mt-2">선생님께 문의해주세요.</p>
          </div>
        ) : (
          <HomeworkForm
            exam={exam}
            questions={(questions || []) as Question[]}
            loggedInStudent={loggedInStudent}
          />
        )}
      </main>
    </div>
  );
}
