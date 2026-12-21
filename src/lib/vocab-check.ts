export type VocabClassId = "심학1" | "교하1" | "심학2" | "심학3";

export const VOCAB_CLASS_OPTIONS: VocabClassId[] = ["심학2", "심학1", "교하1", "심학3"];

export interface VocabWordEntry {
  word: string;
  meaning: string;
}

export interface VocabCheckSession {
  id: string;
  title: string;
  class_name: string;
  test_date: string;
  total_questions: number;
  pass_score: number;
  word_map?: Record<string, VocabWordEntry>;
  is_active: boolean;
  created_at: string;
}

export interface VocabCheckSubmission {
  id: string;
  session_id: string;
  class_name: string;
  student_name: string;
  wrong_numbers: number[];
  wrong_count: number;
  total_questions: number;
  score: number;
  passed: boolean;
  submitted_at: string;
}

/**
 * 학생이 "3, 12, 17 25" 또는 "3-5, 12번"처럼 입력한 텍스트에서
 * 1 ~ maxNum 범위의 오답 문항 번호 배열을 정렬·중복제거해 추출합니다.
 */
export function parseWrongNumbersInput(raw: string, maxNum: number): number[] {
  const nums = new Set<number>();
  const cleaned = (raw || "").replace(/번/g, " ");
  const tokens = cleaned.split(/[\s,;/|]+/).filter(Boolean);

  for (const tok of tokens) {
    const rangeMatch = tok.match(/^(\d+)[-~](\d+)$/);
    if (rangeMatch) {
      const a = Number(rangeMatch[1]);
      const b = Number(rangeMatch[2]);
      const start = Math.min(a, b);
      const end = Math.max(a, b);
      for (let n = start; n <= end && n <= maxNum; n++) {
        if (n >= 1) nums.add(n);
      }
      continue;
    }
    const single = Number(tok.replace(/\D/g, ""));
    if (Number.isInteger(single) && single >= 1 && single <= maxNum) {
      nums.add(single);
    }
  }

  return Array.from(nums).sort((a, b) => a - b);
}

/**
 * 선택 입력: "1. abandon 버리다" 또는 "abandon\t버리다" 형식의 단어 목록을 번호별 맵으로 파싱
 */
export function parseWordListText(raw: string): Record<string, VocabWordEntry> {
  const map: Record<string, VocabWordEntry> = {};
  const lines = (raw || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let autoIdx = 1;
  for (const line of lines) {
    let num = autoIdx;
    let rest = line;

    const numPrefix = line.match(/^(\d{1,3})\s*[.):\-\s]\s*(.+)$/);
    if (numPrefix) {
      num = Number(numPrefix[1]);
      rest = numPrefix[2].trim();
    }

    let word = "";
    let meaning = "";

    if (rest.includes("\t")) {
      const [w, ...m] = rest.split("\t");
      word = w.trim();
      meaning = m.join(" ").trim();
    } else {
      const engMatch = rest.match(/^([A-Za-z][A-Za-z\s'\-\/().]*?)\s+([가-힣].+)$/);
      if (engMatch) {
        word = engMatch[1].trim();
        meaning = engMatch[2].trim();
      } else {
        const parts = rest.split(/\s+/);
        word = parts[0] || "";
        meaning = parts.slice(1).join(" ");
      }
    }

    if (word && num >= 1 && num <= 300) {
      map[String(num)] = { word, meaning };
      autoIdx = num + 1;
    }
  }

  return map;
}

export function calcVocabScore(wrongCount: number, totalQuestions: number): number {
  if (totalQuestions <= 0) return 0;
  const clampedWrong = Math.max(0, Math.min(totalQuestions, wrongCount));
  return Math.round(((totalQuestions - clampedWrong) / totalQuestions) * 100);
}
