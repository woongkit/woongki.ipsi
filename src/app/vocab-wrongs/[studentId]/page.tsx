export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { VocabWrongsViewer, VocabTestItem, CumulativeWordItem } from "./VocabWrongsViewer";

export default async function VocabWrongsPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  const supabase = await createClient();

  const { data: student } = await supabase
    .from("students")
    .select("id, name, nickname, class_name")
    .eq("id", studentId)
    .single();

  if (!student) notFound();

  // 오답 단어 (시험 정보 및 단어 정보 포함)
  const { data: wrongs } = await supabase
    .from("student_vocab_wrongs")
    .select("id, vocab_test_id, created_at, vocab_tests(id, title, test_date), vocab_words(id, word, meaning)")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false });

  // 1. 시험별 그룹핑
  const testMap = new Map<string, VocabTestItem>();
  // 2. 전체 누적 단어 그룹핑
  const wordMap = new Map<string, CumulativeWordItem>();

  (wrongs || []).forEach((w: any) => {
    const word = w.vocab_words?.word?.trim();
    const meaning = w.vocab_words?.meaning?.trim() || "";
    if (!word) return;

    const testId = w.vocab_test_id || "unknown";
    const testTitle = w.vocab_tests?.title || "기타 단어 시험";
    const testDate = w.vocab_tests?.test_date || null;

    // 시험별 묶기
    if (!testMap.has(testId)) {
      testMap.set(testId, {
        id: testId,
        title: testTitle,
        date: testDate,
        words: [],
      });
    }
    testMap.get(testId)!.words.push({
      id: w.vocab_words?.id || w.id,
      word,
      meaning,
      wrongId: w.id,
      createdAt: w.created_at,
    });

    // 전체 누적 묶기
    const key = word.toLowerCase();
    if (!wordMap.has(key)) {
      wordMap.set(key, {
        word,
        meaning,
        count: 0,
        tests: [],
      });
    }
    const item = wordMap.get(key)!;
    item.count++;
    if (!item.tests.some((t) => t.id === testId)) {
      item.tests.push({ id: testId, title: testTitle, date: testDate });
    }
  });

  // 시험 최신순 정렬
  const tests = Array.from(testMap.values()).sort((a, b) => {
    if (a.date && b.date) return b.date.localeCompare(a.date);
    return 0;
  });

  // 누적 단어 오답순 및 알파벳순 기본 정렬
  const allWords = Array.from(wordMap.values()).sort(
    (a, b) => b.count - a.count || a.word.localeCompare(b.word)
  );

  return (
    <div className="min-h-screen flex flex-col wk-canvas relative selection:bg-[#111113] selection:text-white">
      <SiteNav active="mypage" />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-9">
        <VocabWrongsViewer
          student={student as any}
          tests={tests}
          allWords={allWords}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
