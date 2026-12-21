export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { normalizeClassName } from "@/lib/classes";
import { VocabWrongsViewer, VocabTestItem, CumulativeWordItem } from "./VocabWrongsViewer";

function getAdminDb() {
  return createSupabaseAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

interface WordMapEntry {
  word?: string;
  meaning?: string;
}

export default async function VocabWrongsPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  const supabase = await createClient();
  const adminDb = getAdminDb();

  const { data: student } = await supabase
    .from("students")
    .select("id, name, nickname, class_name")
    .eq("id", studentId)
    .single();

  if (!student) notFound();

  const studentClass = normalizeClassName(student.class_name);

  // 1) 기존 단어시험 오답 (student_vocab_wrongs) + 2) 신규 QR 단어 오답 (vocab_check_submissions)
  const [{ data: wrongs }, { data: qrSubs }] = await Promise.all([
    supabase
      .from("student_vocab_wrongs")
      .select("id, vocab_test_id, created_at, vocab_tests(id, title, test_date), vocab_words(id, word, meaning)")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false }),
    adminDb
      .from("vocab_check_submissions")
      .select("id, session_id, class_name, student_name, wrong_numbers, submitted_at")
      .eq("student_name", student.name)
      .order("submitted_at", { ascending: false }),
  ]);

  // 1. 시험별 그룹핑
  const testMap = new Map<string, VocabTestItem>();
  // 2. 전체 누적 단어 그룹핑
  const wordMap = new Map<string, CumulativeWordItem>();

  // Legacy student_vocab_wrongs 병합
  (wrongs || []).forEach((w: any) => {
    const word = w.vocab_words?.word?.trim();
    const meaning = w.vocab_words?.meaning?.trim() || "";
    if (!word) return;

    const testId = w.vocab_test_id || "unknown";
    const testTitle = w.vocab_tests?.title || "기타 단어 시험";
    const testDate = w.vocab_tests?.test_date || null;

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

  // 신규 QR 단어 오답 (vocab_check_submissions + vocab_check_sessions.word_map) 병합
  const rawQrSubs = (qrSubs || []) as Array<{
    id: string;
    session_id: string;
    class_name: string;
    student_name: string;
    wrong_numbers: number[] | null;
    submitted_at: string;
  }>;

  // 같은 반 제출 우선, 없으면 이름 일치 전체 사용
  const exactClassQr = rawQrSubs.filter((s) => normalizeClassName(s.class_name) === studentClass);
  const matchedQrSubs = exactClassQr.length > 0 ? exactClassQr : rawQrSubs;

  // 세션당 최신 제출본 1건만 유지 (중복 제출 방지)
  const latestBySession = new Map<string, (typeof matchedQrSubs)[number]>();
  for (const sub of matchedQrSubs) {
    if (!latestBySession.has(sub.session_id)) {
      latestBySession.set(sub.session_id, sub);
    }
  }

  const sessionIds = Array.from(latestBySession.keys());
  if (sessionIds.length > 0) {
    const { data: sessions } = await adminDb
      .from("vocab_check_sessions")
      .select("id, title, test_date, word_map")
      .in("id", sessionIds);

    const sessionById = new Map<
      string,
      { id: string; title: string; test_date: string | null; word_map: Record<string, WordMapEntry> | null }
    >();
    for (const ses of (sessions || []) as any[]) {
      sessionById.set(ses.id, ses);
    }

    for (const sub of latestBySession.values()) {
      const ses = sessionById.get(sub.session_id);
      const wrongNums = Array.isArray(sub.wrong_numbers) ? sub.wrong_numbers : [];
      if (wrongNums.length === 0) continue;

      const testId = `qr:${sub.session_id}`;
      const testTitle = ses?.title || "단어 오답 QR 테스트";
      const testDate = ses?.test_date || sub.submitted_at?.slice(0, 10) || null;
      const wMap = (ses?.word_map && typeof ses.word_map === "object" ? ses.word_map : {}) as Record<
        string,
        WordMapEntry
      >;

      if (!testMap.has(testId)) {
        testMap.set(testId, {
          id: testId,
          title: testTitle,
          date: testDate,
          words: [],
        });
      }

      const uniqueNums = Array.from(new Set(wrongNums)).sort((a, b) => a - b);
      for (const num of uniqueNums) {
        const entry = wMap[String(num)];
        const word = entry?.word?.trim() || `${num}번 단어`;
        const meaning = entry?.meaning?.trim() || (entry ? "" : `문항 #${num}`);

        testMap.get(testId)!.words.push({
          id: `${sub.id}-${num}`,
          word,
          meaning,
          wrongId: `${sub.id}-${num}`,
          createdAt: sub.submitted_at,
        });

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
        if (!item.meaning && meaning) item.meaning = meaning;
        item.count++;
        if (!item.tests.some((t) => t.id === testId)) {
          item.tests.push({ id: testId, title: testTitle, date: testDate });
        }
      }
    }
  }

  // 시험 최신순 정렬
  const tests = Array.from(testMap.values()).sort((a, b) => {
    if (a.date && b.date) return b.date.localeCompare(a.date);
    if (a.date) return -1;
    if (b.date) return 1;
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
