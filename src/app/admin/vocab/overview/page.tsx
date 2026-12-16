export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BookOpenCheck } from "lucide-react";

export default async function VocabOverviewPage() {
  const supabase = await createClient();

  const [{ data: tests }, { data: allWords }, { data: wrongs }, { data: students }] = await Promise.all([
    supabase.from("vocab_tests").select("id, title, test_date").order("test_date", { ascending: false }),
    supabase.from("vocab_words").select("id, vocab_test_id"),
    supabase.from("student_vocab_wrongs").select("vocab_test_id, student_id"),
    supabase.from("students").select("id, name, class_name").order("class_name").order("name"),
  ]);

  // testId → total words
  const wordCount: Record<string, number> = {};
  (allWords || []).forEach((w: any) => {
    wordCount[w.vocab_test_id] = (wordCount[w.vocab_test_id] || 0) + 1;
  });

  // testId → studentId → wrong count
  const wrongCount: Record<string, Record<string, number>> = {};
  (wrongs || []).forEach((w: any) => {
    if (!wrongCount[w.vocab_test_id]) wrongCount[w.vocab_test_id] = {};
    wrongCount[w.vocab_test_id][w.student_id] = (wrongCount[w.vocab_test_id][w.student_id] || 0) + 1;
  });

  // 반별 학생 그룹
  const byClass: Record<string, any[]> = {};
  (students || []).forEach((s: any) => {
    const cls = s.class_name || "반 미지정";
    if (!byClass[cls]) byClass[cls] = [];
    byClass[cls].push(s);
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-purple-600" />
            <h1 className="text-xl font-bold text-gray-800">단어 오답 오버뷰</h1>
          </div>
          <Link href="/admin/vocab">
            <Button variant="outline" size="sm">뒤로</Button>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-8">
        {(!tests || tests.length === 0) ? (
          <div className="text-center py-20 text-gray-400">등록된 단어시험이 없습니다.</div>
        ) : (
          (tests || []).map((test: any) => {
            const total = wordCount[test.id] || 0;
            const testWrongs = wrongCount[test.id] || {};

            // 오답 있는 학생 수
            const studentsWithWrongs = (students || []).filter((s: any) => testWrongs[s.id] > 0).length;

            return (
              <div key={test.id}>
                {/* 시험 헤더 */}
                <div className="flex items-baseline gap-3 mb-3">
                  <h2 className="text-[16px] font-bold text-gray-800">{test.title}</h2>
                  <span className="text-xs text-gray-400">
                    {test.test_date ? new Date(test.test_date).toLocaleDateString("ko-KR") : "날짜 미지정"}
                    {" · "}총 {total}단어
                    {studentsWithWrongs > 0 && ` · 오답 있는 학생 ${studentsWithWrongs}명`}
                  </span>
                  <Link href={`/admin/vocab/${test.id}`} className="ml-auto text-xs text-purple-600 hover:underline">
                    편집 →
                  </Link>
                </div>

                {/* 반별 학생 오답 테이블 */}
                <div className="space-y-3">
                  {Object.entries(byClass).map(([cls, clsStudents]) => (
                    <div key={cls} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                      <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500">
                        {cls}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-px bg-gray-100">
                        {(clsStudents as any[]).map((s: any) => {
                          const wrong = testWrongs[s.id] || 0;
                          const pct = total > 0 ? Math.round((wrong / total) * 100) : 0;
                          const color =
                            wrong === 0 ? "bg-white text-gray-400"
                            : pct >= 70 ? "bg-red-50 text-red-700"
                            : pct >= 40 ? "bg-orange-50 text-orange-700"
                            : "bg-yellow-50 text-yellow-700";
                          return (
                            <div key={s.id} className={`${color} px-3 py-2.5 bg-white`}>
                              <p className="text-[12px] font-semibold text-gray-700 truncate">{s.name}</p>
                              {wrong === 0 ? (
                                <p className="text-[11px] text-gray-300">오답 없음</p>
                              ) : (
                                <p className={`text-[13px] font-black ${
                                  pct >= 70 ? "text-red-600" : pct >= 40 ? "text-orange-500" : "text-yellow-600"
                                }`}>
                                  {wrong}<span className="text-[10px] font-normal text-gray-400">/{total}</span>
                                  <span className="text-[10px] ml-1 font-medium">({pct}%)</span>
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </main>
    </div>
  );
}
