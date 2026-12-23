import rawWordMaster from "@/data/wordmaster_2000.json";

export interface WordMasterEntry {
  day: number;
  num: number;
  word: string;
  meaning: string;
}

export type VocabTierKey = "main" | "re1" | "re2";
export type VocabDirectionMode = "en2ko" | "ko2en" | "mixed";

export interface GeneratedVocabQuestion extends WordMasterEntry {
  order: number; // 1-based question number on sheet
  askMode: "en2ko" | "ko2en";
}

const BY_DAY: Record<number, WordMasterEntry[]> = {};
for (const [k, list] of Object.entries(rawWordMaster as Record<string, WordMasterEntry[]>)) {
  const dayNum = Number(k);
  if (Number.isFinite(dayNum) && Array.isArray(list)) {
    BY_DAY[dayNum] = list;
  }
}

export const WORDMASTER_ALL_DAYS: number[] = Object.keys(BY_DAY)
  .map(Number)
  .sort((a, b) => a - b);

export const TIER_META: Record<
  VocabTierKey,
  {
    code: string;
    label: string;
    shortLabel: string;
    subtitle: string;
    notice: string;
  }
> = {
  main: {
    code: "MAIN",
    label: "본시험",
    shortLabel: "본시험",
    subtitle: "정규 본시험 (90점 이상 1차 통과)",
    notice: "90점 이상 통과 · 90점 미만 재시험",
  },
  re1: {
    code: "RETEST 1",
    label: "재시험",
    shortLabel: "재시험",
    subtitle: "1차 재시험 (미출제 단어 우선 · 신규 셔플)",
    notice: "1차 90점 미만 대상 · 90점 이상 통과",
  },
  re2: {
    code: "RETEST 2",
    label: "재재시험",
    shortLabel: "재재시험",
    subtitle: "2차 재재시험 (누적 오답 집중 · 신규 셔플)",
    notice: "재시험 미통과 대상 · 오답 5회 정리 병행",
  },
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getWordsForDays(selectedDays: number[]): WordMasterEntry[] {
  const sorted = Array.from(new Set(selectedDays))
    .filter((d) => Boolean(BY_DAY[d]))
    .sort((a, b) => a - b);
  const out: WordMasterEntry[] = [];
  for (const d of sorted) {
    out.push(...BY_DAY[d]);
  }
  return out;
}

export function formatDayRangeLabel(selectedDays: number[]): string {
  const sorted = Array.from(new Set(selectedDays))
    .filter((d) => Boolean(BY_DAY[d]))
    .sort((a, b) => a - b);
  if (sorted.length === 0) return "범위 미선택";
  const pad = (n: number) => String(n).padStart(2, "0");
  if (sorted.length === 1) return `Day ${pad(sorted[0])}`;

  // Group into contiguous spans: e.g. [1,2,3] -> Day 01–03; [1,2,5] -> Day 01–02, 05
  const spans: Array<[number, number]> = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      spans.push([start, prev]);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  spans.push([start, prev]);

  return (
    "Day " +
    spans
      .map(([s, e]) => (s === e ? pad(s) : `${pad(s)}–${pad(e)}`))
      .join(", ")
  );
}

function assignAskModes(
  items: WordMasterEntry[],
  direction: VocabDirectionMode,
  rng: () => number
): GeneratedVocabQuestion[] {
  return items.map((item, idx) => {
    let askMode: "en2ko" | "ko2en" = "en2ko";
    if (direction === "ko2en") askMode = "ko2en";
    else if (direction === "mixed") askMode = rng() < 0.3 ? "ko2en" : "en2ko";
    return {
      ...item,
      order: idx + 1,
      askMode,
    };
  });
}

/**
 * Generates 3 balanced, distinct word sets (본시험 / 재시험 / 재재시험) from any selected Day list.
 * - Evenly distributes questions across selected Days.
 * - 재시험 prioritizes unseen words from each Day first, then fills from shuffled 본시험.
 * - 재재시험 prioritizes words not in 재시험 first, then freshly shuffles.
 */
export function generateVocabTierSets(params: {
  selectedDays: number[];
  questionCount: number;
  direction: VocabDirectionMode;
  seedOffset?: number;
}): Record<VocabTierKey, GeneratedVocabQuestion[]> {
  const { selectedDays, questionCount, direction, seedOffset = 0 } = params;
  const days = Array.from(new Set(selectedDays))
    .filter((d) => Boolean(BY_DAY[d]))
    .sort((a, b) => a - b);

  if (days.length === 0) {
    return { main: [], re1: [], re2: [] };
  }

  const totalPool = days.reduce((acc, d) => acc + BY_DAY[d].length, 0);
  const targetCount = Math.max(1, Math.min(totalPool, questionCount));

  const daySig = days.reduce((acc, d, i) => acc + d * (i + 7), 0);
  const rng1 = mulberry32(daySig * 1009 + targetCount * 31 + seedOffset * 7919 + 11);
  const rng2 = mulberry32(daySig * 2027 + targetCount * 53 + seedOffset * 7919 + 29);
  const rng3 = mulberry32(daySig * 3041 + targetCount * 71 + seedOffset * 7919 + 47);

  const base = Math.floor(targetCount / days.length);
  const rem = targetCount % days.length;

  const mainRaw: WordMasterEntry[] = [];
  const re1Raw: WordMasterEntry[] = [];
  const re2Raw: WordMasterEntry[] = [];

  days.forEach((d, idx) => {
    const pool = BY_DAY[d];
    const need = Math.min(pool.length, base + (idx < rem ? 1 : 0));

    const p1 = shuffleWithRng(pool, rng1);
    const pick1 = p1.slice(0, need);
    const unseen1 = p1.slice(need);
    mainRaw.push(...pick1);

    const pick2 = [
      ...unseen1,
      ...shuffleWithRng(pick1, rng2).slice(0, Math.max(0, need - unseen1.length)),
    ].slice(0, need);
    re1Raw.push(...pick2);

    const inPick2 = new Set(pick2.map((x) => x.word));
    const unseen2 = shuffleWithRng(
      pool.filter((x) => !inPick2.has(x.word)),
      rng3
    );
    const pick3 = [
      ...unseen2,
      ...shuffleWithRng(
        pool.filter((x) => inPick2.has(x.word)),
        rng3
      ).slice(0, Math.max(0, need - unseen2.length)),
    ].slice(0, need);
    re2Raw.push(...pick3);
  });

  return {
    main: assignAskModes(shuffleWithRng(mainRaw, rng1), direction, rng1),
    re1: assignAskModes(shuffleWithRng(re1Raw, rng2), direction, rng2),
    re2: assignAskModes(shuffleWithRng(re2Raw, rng3), direction, rng3),
  };
}

export function buildWordMapFromQuestions(
  items: GeneratedVocabQuestion[]
): Record<string, { word: string; meaning: string }> {
  const map: Record<string, { word: string; meaning: string }> = {};
  items.forEach((it, idx) => {
    map[String(idx + 1)] = { word: it.word, meaning: it.meaning };
  });
  return map;
}
