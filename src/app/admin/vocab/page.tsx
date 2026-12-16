export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BookOpenCheck, Trash2, ChevronRight, BarChart2 } from "lucide-react";
import { CreateVocabForm } from "./CreateVocabForm";
import { VocabCopyButton } from "./VocabCopyButton";
import { VocabTitleEditor } from "./VocabTitleEditor";
import { VocabDeleteButton } from "./VocabDeleteButton";
import { VocabExcelImportModal } from "./VocabExcelImportModal";

export default async function VocabAdminPage() {
  const supabase = await createClient();
  const { data: tests } = await supabase
    .from("vocab_tests")
    .select("*, vocab_words(count)")
    .order("created_at", { ascending: false });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-purple-600" />
            <h1 className="text-xl font-black text-slate-900">단어 오답 관리</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/admin/vocab/overview">
              <Button variant="outline" size="sm" className="gap-1 border-slate-300 text-slate-800 font-semibold hover:bg-slate-100">
                <BarChart2 className="w-4 h-4" /> 오버뷰
              </Button>
            </Link>
            <Link href="/admin">
              <Button variant="outline" size="sm" className="border-slate-300 text-slate-800 font-semibold hover:bg-slate-100">뒤로</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <CreateVocabForm />

        <div>
          <h2 className="font-bold text-slate-900 text-base mb-3">단어시험 목록</h2>
          {(!tests || tests.length === 0) ? (
            <div className="text-center py-12 text-slate-500 border border-dashed border-slate-300 rounded-xl bg-white">
              <BookOpenCheck className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
              <p className="text-sm font-medium">등록된 단어시험이 없습니다.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {tests.map((test: any) => {
                const wordCount = test.vocab_words?.[0]?.count ?? 0;
                return (
                  <div key={test.id} className="flex items-center bg-white border border-slate-200 rounded-xl hover:border-purple-300 hover:shadow-md transition-all group">
                    <Link
                      href={`/admin/vocab/${test.id}`}
                      className="flex items-center justify-between flex-1 px-4 py-3"
                    >
                      <div>
                        <p className="font-bold text-slate-900 group-hover:text-purple-700">{test.title}</p>
                        <p className="text-xs text-slate-600 font-semibold mt-0.5">
                          {test.test_date
                            ? new Date(test.test_date).toLocaleDateString("ko-KR")
                            : "날짜 미지정"}
                          {" · "}단어 {wordCount}개
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600" />
                    </Link>
                    <div className="pr-3 flex items-center gap-1.5">
                      <VocabExcelImportModal
                        testId={test.id}
                        testTitle={test.title}
                        variant="button"
                        buttonText="엑셀 추가"
                        className="py-1 px-2.5 text-xs font-semibold"
                      />
                      <VocabTitleEditor testId={test.id} title={test.title} />
                      <VocabCopyButton
                        testId={test.id}
                        originalTitle={test.title}
                        originalDate={test.test_date}
                      />
                      <VocabDeleteButton testId={test.id} title={test.title} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
