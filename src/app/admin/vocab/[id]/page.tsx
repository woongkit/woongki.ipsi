export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BookOpenCheck } from "lucide-react";
import { WrongMarker } from "./WrongMarker";
import { VocabExcelImportModal } from "../VocabExcelImportModal";

export default async function VocabTestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: test }, { data: words }, { data: students }] = await Promise.all([
    supabase.from("vocab_tests").select("*").eq("id", id).single(),
    supabase.from("vocab_words").select("*").eq("vocab_test_id", id).order("word"),
    supabase.from("students").select("id, name, class_name, nickname").order("class_name").order("name"),
  ]);

  if (!test) notFound();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-purple-600" />
            <div>
              <h1 className="text-lg font-black text-slate-900">{test.title}</h1>
              {test.test_date && (
                <p className="text-xs text-slate-600 font-semibold mt-0.5">
                  {new Date(test.test_date).toLocaleDateString("ko-KR")} · 단어 {words?.length ?? 0}개
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <VocabExcelImportModal
              testId={id}
              testTitle={test.title}
              existingWords={words ?? []}
            />
            <Link href="/admin/vocab">
              <Button variant="outline" size="sm" className="border-slate-300 text-slate-800 font-semibold hover:bg-slate-100">뒤로</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        <WrongMarker
          testId={id}
          testTitle={test.title}
          words={words ?? []}
          students={students ?? []}
        />
      </main>
    </div>
  );
}
