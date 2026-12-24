import { normalizeClassName } from "@/lib/classes";
import { OMR_EXAM_SETS, type OmrSubmissionRow } from "@/lib/omr-sets";

export type TextbookCategory =
  | "antifreeze"
  | "madotung"
  | "grammar"
  | "vocab"
  | "listening"
  | "clinic"
  | "other";

export interface HomeworkTextbookItem {
  id: string;
  category: TextbookCategory;
  categoryLabel: string;
  bookTitle: string;
  subtitle?: string;
  tasks: string[];
  omrRequired: boolean;
  omrExamKey?: string;
  omrScope?: string;
  omrHref?: string;
}

export interface HomeworkPdfLink {
  label: string;
  url: string;
}

export interface ParsedHomeworkPlan {
  noticeId: string;
  noticeTitle: string;
  noticeCreatedAt: string;
  dueLabel: string;
  items: HomeworkTextbookItem[];
  pdfLinks: HomeworkPdfLink[];
  videoUrl: string | null;
}

export interface OmrMatchStatus {
  submitted: boolean;
  submissionId?: string;
  score?: number;
  maxScore?: number;
  wrongCount?: number;
  percentage?: number;
  submittedAt?: string;
}

export interface NextClassInfo {
  dateIso: string;
  shortLabel: string; // e.g. "12/26(토) 13:00"
  dayLabel: string; // e.g. "토"
  dDay: number; // 0 = 오늘, 1 = 내일, 2 = D-2 ...
  dDayBadge: string; // e.g. "오늘 수업", "내일 수업", "D-2"
}

const KOR_DAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

const CLASS_SESSIONS: Record<string, Array<{ day: number; hour: number; minute: number }>> = {
  심학1: [
    { day: 2, hour: 18, minute: 0 },
    { day: 4, hour: 18, minute: 0 },
  ],
  교하1: [
    { day: 3, hour: 20, minute: 0 },
    { day: 6, hour: 13, minute: 0 },
  ],
  심학2: [
    { day: 1, hour: 18, minute: 0 },
    { day: 3, hour: 18, minute: 0 },
  ],
  심학3: [
    { day: 2, hour: 20, minute: 0 },
    { day: 6, hour: 15, minute: 0 },
  ],
};

/**
 * Compute the next upcoming regular class session in KST (UTC+9).
 */
export function getNextClassSchedule(className: string, now = new Date()): NextClassInfo {
  const norm = normalizeClassName(className);
  const sessions = CLASS_SESSIONS[norm] || CLASS_SESSIONS["심학1"];

  // Convert current timestamp to KST wall-clock components
  const kstNowMs = now.getTime() + 9 * 60 * 60 * 1000;
  const kstNow = new Date(kstNowMs);
  const curY = kstNow.getUTCFullYear();
  const curM = kstNow.getUTCMonth();
  const curD = kstNow.getUTCDate();
  const curHour = kstNow.getUTCHours();
  const curMin = kstNow.getUTCMinutes();

  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(Date.UTC(curY, curM, curD + offset));
    const dow = candidate.getUTCDay();
    const match = sessions.find((s) => s.day === dow);
    if (!match) continue;

    // If today, consider class upcoming until 2 hours after start time
    if (offset === 0 && curHour * 60 + curMin >= (match.hour + 2) * 60 + match.minute) {
      continue;
    }

    const y = candidate.getUTCFullYear();
    const m = candidate.getUTCMonth() + 1;
    const d = candidate.getUTCDate();
    const hh = String(match.hour).padStart(2, "0");
    const mm = String(match.minute).padStart(2, "0");
    const dayLabel = KOR_DAYS[dow];

    const dDayBadge =
      offset === 0 ? "오늘 수업" : offset === 1 ? "내일 수업" : `D-${offset}`;

    return {
      dateIso: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      shortLabel: `${m}/${d}(${dayLabel}) ${hh}:${mm}`,
      dayLabel,
      dDay: offset,
      dDayBadge,
    };
  }

  return {
    dateIso: "",
    shortLabel: "다음 수업",
    dayLabel: "",
    dDay: 0,
    dDayBadge: "예정",
  };
}

function classifyTextbook(heading: string): {
  category: TextbookCategory;
  categoryLabel: string;
  cleanTitle: string;
  subtitle?: string;
} {
  const raw = heading.trim();
  const lower = raw.toLowerCase();

  // Extract trailing parenthetical as optional subtitle
  let mainPart = raw
    .replace(/^자체\s*듣기\s*교재\s*/i, "")
    .replace(/^자체\s*교재\s*/i, "")
    .trim();
  let subtitle: string | undefined;

  const parenMatch = mainPart.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  if (parenMatch) {
    mainPart = parenMatch[1].trim();
    subtitle = parenMatch[2].trim();
  }

  if (lower.includes("antifreeze") || raw.includes("안티프리즈")) {
    return {
      category: "antifreeze",
      categoryLabel: "독해 · 자체교재",
      cleanTitle: mainPart,
      subtitle,
    };
  }
  if (raw.includes("마더텅") || raw.includes("미니모고") || raw.includes("미니모의고사")) {
    return {
      category: "madotung",
      categoryLabel: "독해 · 미니모고",
      cleanTitle: mainPart,
      subtitle,
    };
  }
  if (raw.includes("어법끝") || raw.includes("어법") || raw.includes("문법")) {
    return {
      category: "grammar",
      categoryLabel: "어법",
      cleanTitle: mainPart,
      subtitle,
    };
  }
  if (raw.includes("워드마스터") || raw.includes("워마") || raw.includes("단어")) {
    return {
      category: "vocab",
      categoryLabel: "단어 암기",
      cleanTitle: mainPart,
      subtitle,
    };
  }
  if (lower.includes("ear warmer") || raw.includes("듣기")) {
    return {
      category: "listening",
      categoryLabel: "듣기",
      cleanTitle: mainPart,
      subtitle,
    };
  }
  if (raw.includes("클리닉") || lower.includes("clinic")) {
    return {
      category: "clinic",
      categoryLabel: "클리닉",
      cleanTitle: mainPart,
      subtitle,
    };
  }

  return {
    category: "other",
    categoryLabel: "과제",
    cleanTitle: mainPart,
    subtitle,
  };
}

const VALID_OMR_KEYS = new Set(OMR_EXAM_SETS.map((s) => s.key));

function extractOmrInfo(
  sectionLines: string[],
  category: TextbookCategory,
  myClass: string
): { omrRequired: boolean; omrExamKey?: string; omrScope?: string; omrHref?: string } {
  const joined = sectionLines.join("\n");

  // 1) Explicit /omr?exam=... URL inside section
  const urlMatch = joined.match(/https?:\/\/[^\s)]+\/omr\?[^\s)]+/i) || joined.match(/\/omr\?[^\s)]+/i);
  if (urlMatch) {
    try {
      const rawUrl = urlMatch[0];
      const parsed = new URL(rawUrl.startsWith("http") ? rawUrl : `https://woongki-ipsi.vercel.app${rawUrl}`);
      const examKey = parsed.searchParams.get("exam") || undefined;
      const dayParam = parsed.searchParams.get("day") || undefined;
      if (examKey && VALID_OMR_KEYS.has(examKey)) {
        const nextParams = new URLSearchParams();
        nextParams.set("exam", examKey);
        if (dayParam) nextParams.set("day", dayParam);
        if (myClass) nextParams.set("class", myClass);
        return {
          omrRequired: true,
          omrExamKey: examKey,
          omrScope: dayParam,
          omrHref: `/omr?${nextParams.toString()}`,
        };
      }
    } catch {
      // fall through
    }
  }

  // 2) Auto-infer for 고1 ANTIFREEZE! VOL. 1 (심학1 / 교하1) when DAY XX is mentioned
  if (
    category === "antifreeze" &&
    (myClass === "심학1" || myClass === "교하1") &&
    !joined.toUpperCase().includes("H3")
  ) {
    const dayMatches = [...joined.matchAll(/DAY\s*0?(\d{1,2})/gi)];
    if (dayMatches.length > 0) {
      // Prefer the DAY mentioned next to 숙제/OMR if multiple exist
      let chosenNum = dayMatches[0][1];
      for (const line of sectionLines) {
        if (/숙제|OMR|풀이/i.test(line)) {
          const m = line.match(/DAY\s*0?(\d{1,2})/i);
          if (m) {
            chosenNum = m[1];
            break;
          }
        }
      }
      const scope = `DAY ${String(Number(chosenNum)).padStart(2, "0")}`;
      const nextParams = new URLSearchParams({
        exam: "antifreeze-vol1",
        day: scope,
        class: myClass,
      });
      return {
        omrRequired: true,
        omrExamKey: "antifreeze-vol1",
        omrScope: scope,
        omrHref: `/omr?${nextParams.toString()}`,
      };
    }
  }

  // 3) Auto-infer for 심학2 마더텅 if matching OMR key exists
  if (category === "madotung" && myClass === "심학2") {
    const roundMatch = joined.match(/\[?\s*0?(\d)\s*회차/);
    if (roundMatch) {
      const key = `mt-g2-mini-0${roundMatch[1]}`;
      if (VALID_OMR_KEYS.has(key)) {
        const nextParams = new URLSearchParams({ exam: key, class: myClass });
        return {
          omrRequired: true,
          omrExamKey: key,
          omrHref: `/omr?${nextParams.toString()}`,
        };
      }
    }
  }

  return { omrRequired: false };
}

/**
 * Parse a class homework notice into structured textbook cards + PDF links + review video.
 */
export function parseNoticeToHomeworkPlan(
  notice: { id: string; title: string; content?: string | null; created_at: string },
  myClass: string
): ParsedHomeworkPlan {
  const normClass = normalizeClassName(myClass);
  const lines = (notice.content || "").split(/\r?\n/);

  let dueLabel = "";
  const pdfLinks: HomeworkPdfLink[] = [];
  let videoUrl: string | null = null;

  interface RawSection {
    index: number;
    heading: string;
    lines: string[];
  }
  const sections: RawSection[] = [];
  let currentSection: RawSection | null = null;
  let currentBlock: "body" | "pdf" | "video" = "body";
  let pendingPdfLabel = "";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Due date line
    if (/^[■◼▪●•]?\s*제출\s*기한\s*[:：]/.test(line)) {
      dueLabel = line.replace(/^[■◼▪●•]?\s*제출\s*기한\s*[:：]\s*/, "").trim();
      continue;
    }

    // Special footer blocks (■ 정답 · 해설지 PDF / ■ 수업 복습 영상)
    if (line.startsWith("■")) {
      currentSection = null;
      if (line.includes("PDF") || line.includes("해설지") || line.includes("정답")) {
        currentBlock = "pdf";
      } else if (line.includes("영상") || line.includes("복습")) {
        currentBlock = "video";
      } else {
        currentBlock = "body";
      }
      continue;
    }

    if (currentBlock === "pdf") {
      const urlMatch = line.match(/https?:\/\/[^\s)]+\.pdf[^\s)]*/i) || line.match(/https?:\/\/[^\s)]+/i);
      if (urlMatch) {
        const cleanLabel =
          pendingPdfLabel ||
          line
            .replace(/^[•\-▶\s]+/, "")
            .replace(urlMatch[0], "")
            .replace(/[:：]\s*$/, "")
            .trim() ||
          "정답 · 해설지 PDF";
        pdfLinks.push({ label: cleanLabel, url: urlMatch[0] });
        pendingPdfLabel = "";
      } else if (!line.startsWith("(")) {
        pendingPdfLabel = line
          .replace(/^[•\-▶\s]+/, "")
          .replace(/[:：]\s*$/, "")
          .trim();
      }
      continue;
    }

    if (currentBlock === "video") {
      const ytMatch = line.match(/https?:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/)[^\s)]+/i);
      if (ytMatch && !videoUrl) {
        videoUrl = ytMatch[0];
      }
      continue;
    }

    // Numbered textbook section: "1. 어법끝 START"
    const numMatch = line.match(/^(\d+)\.\s+(.+)$/);
    if (numMatch) {
      currentSection = {
        index: Number(numMatch[1]),
        heading: numMatch[2].trim(),
        lines: [],
      };
      sections.push(currentSection);
      continue;
    }

    if (currentSection) {
      currentSection.lines.push(line);
    }
  }

  // Convert numbered sections into clean textbook items
  const items: HomeworkTextbookItem[] = [];
  for (const sec of sections) {
    // Skip class-wide retest / followup roster section (student sees personalized banner instead)
    if (
      sec.heading.includes("단어 재시험") ||
      sec.heading.includes("보완 대상자") ||
      sec.heading.startsWith("[단어 재시험")
    ) {
      continue;
    }

    const meta = classifyTextbook(sec.heading);
    const omr = extractOmrInfo([sec.heading, ...sec.lines], meta.category, normClass);

    const tasks: string[] = [];
    for (const l of sec.lines) {
      // Skip standalone URL lines (▶ https://...) or note lines about QR URL
      if (/^[▶→]?\s*[^:]*:\s*https?:\/\//i.test(l)) continue;
      if (/^https?:\/\//i.test(l)) continue;
      if (l.startsWith("※") && l.includes("QR")) continue;
      const cleaned = l.replace(/^[•\-·▶]\s*/, "").trim();
      if (cleaned) tasks.push(cleaned);
    }

    items.push({
      id: `${notice.id}-${sec.index}-${meta.category}`,
      category: meta.category,
      categoryLabel: omr.omrRequired ? "독해 · OMR 필수" : meta.categoryLabel,
      bookTitle: meta.cleanTitle,
      subtitle: meta.subtitle,
      tasks,
      ...omr,
    });
  }

  return {
    noticeId: notice.id,
    noticeTitle: notice.title,
    noticeCreatedAt: notice.created_at,
    dueLabel,
    items,
    pdfLinks,
    videoUrl,
  };
}

/**
 * Check if a student has submitted the required OMR for a textbook homework item.
 */
export function matchHomeworkOmrSubmission(
  item: HomeworkTextbookItem,
  submissions: OmrSubmissionRow[]
): OmrMatchStatus {
  if (!item.omrRequired || !item.omrExamKey) {
    return { submitted: false };
  }

  const wantedScope = (item.omrScope || "").trim().toUpperCase();

  const matched = submissions.find((sub) => {
    if (sub.exam_key !== item.omrExamKey) return false;
    if (!wantedScope) return true;
    const subScope = (sub.scope_label || "").trim().toUpperCase();
    return subScope === wantedScope || subScope.includes(wantedScope);
  });

  if (!matched) {
    return { submitted: false };
  }

  return {
    submitted: true,
    submissionId: matched.id,
    score: Number(matched.score ?? 0),
    maxScore: Number(matched.max_score ?? 0),
    wrongCount: Number(matched.wrong_count ?? 0),
    percentage: Number(matched.percentage ?? 0),
    submittedAt: matched.submitted_at,
  };
}
