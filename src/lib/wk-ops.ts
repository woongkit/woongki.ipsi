import * as XLSX from "xlsx";
import { getClassDef, normalizeClassName, WK_CLASSES } from "./classes";

export type AttendanceStatus = "present" | "late" | "absent" | "early_leave";
export type HomeworkStatus = "done" | "partial" | "missing" | "none";
export type ClinicGrade = "A" | "B" | "C" | "incomplete";

export interface DailyRecord {
  id: string;
  student_id: string;
  class_name: string;
  record_date: string; // YYYY-MM-DD
  week_label: string;  // e.g. '12월 3주차'
  attendance: AttendanceStatus;
  vocab_entered?: boolean;
  clinic_entered?: boolean;
  vocab_score: number; // 0~100
  vocab_range?: string | null; // e.g. '워마 Day 04–06'
  homework_status: HomeworkStatus;
  clinic_grade: ClinicGrade;
  retest_required: boolean;
  retest_date?: string | null;
  retest_score: number | null;
  retest2_date?: string | null;
  retest2_score?: number | null;
  retest_completed: boolean;
  retest_reason: string;
  weekend_summon: boolean;
  makeup_date?: string | null;
  weekend_completed: boolean;
  memo: string;
  feedback_attitude?: string | null;
  feedback_diagnosis?: string | null;
  feedback_prescription?: string | null;
  feedback_sent?: boolean;
  feedback_sent_at?: string | null;
  updated_at?: string;
}

export interface OnboardingState {
  isNewStudent?: boolean;
  noticeSent?: boolean;
  parentNoticeSent?: boolean;
  studentNoticeSent?: boolean;
  firstDay?: string;
  initialConsultDate?: string;
  initialConsultDone?: boolean;
  initialConsultMemo?: string;
  firstClassParentCallDone?: boolean;
  contactExported?: boolean;
}

export interface WkStudentRow {
  id: string;
  name: string;
  student_code: string;
  class_name: string | null;
  student_phone?: string | null;
  parent_phone?: string | null;
  parent_email?: string | null;
  tuition?: number | null;
  memo?: string | null;
  onboarding?: OnboardingState | null;
  created_at?: string;
}

export interface ParsedCandidate {
  tempId: string;
  name: string;
  class_name: string;
  student_phone: string;
  parent_phone: string;
  student_code: string;
  first_day?: string;
  memo: string;
}

export const ATTENDANCE_META: Record<
  AttendanceStatus,
  { label: string; activeCls: string; badgeCls: string }
> = {
  present: {
    label: "출석",
    activeCls: "bg-slate-900 text-white border-slate-900",
    badgeCls: "bg-slate-100 text-slate-800 border-slate-200",
  },
  late: {
    label: "지각",
    activeCls: "bg-amber-500 text-white border-amber-500",
    badgeCls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  absent: {
    label: "결석",
    activeCls: "bg-rose-600 text-white border-rose-600",
    badgeCls: "bg-rose-50 text-rose-700 border-rose-200",
  },
  early_leave: {
    label: "조퇴",
    activeCls: "bg-blue-600 text-white border-blue-600",
    badgeCls: "bg-blue-50 text-blue-700 border-blue-200",
  },
};

export const HOMEWORK_META: Record<HomeworkStatus, { label: string; badgeCls: string }> = {
  done: { label: "완료", badgeCls: "bg-slate-50 text-slate-800 border-slate-200" },
  partial: { label: "미흡", badgeCls: "bg-amber-50 text-amber-700 border-amber-200" },
  missing: { label: "미제출", badgeCls: "bg-rose-50 text-rose-700 border-rose-200" },
  none: { label: "없음", badgeCls: "bg-zinc-50 text-zinc-500 border-zinc-200" },
};

export type ClinicFollowupPlan =
  | "next_class"
  | "before_next_class"
  | "homework"
  | "custom_date"
  | "";

export const CLINIC_FOLLOWUP_OPTIONS: Array<{
  key: Exclude<ClinicFollowupPlan, "">;
  label: string;
  memoTag: string;
}> = [
  { key: "next_class", label: "다음 수업 시간 보완", memoTag: "다음 수업 시간 보완" },
  { key: "before_next_class", label: "다음 수업 전 보완", memoTag: "다음 수업 전 보완" },
  { key: "homework", label: "과제로 대체", memoTag: "과제로 대체" },
  { key: "custom_date", label: "요일 지정", memoTag: "" },
];

const FOLLOWUP_MEMO_TAGS = [
  "다음 수업 시간 보완",
  "다음 수업 전 보완",
  "과제로 대체",
];

export function detectClinicFollowup(
  memo?: string | null,
  makeupDate?: string | null
): ClinicFollowupPlan {
  if (makeupDate && makeupDate.trim()) return "custom_date";
  const m = (memo || "").trim();
  if (!m) return "";
  if (m.includes("다음 수업 전 보완")) return "before_next_class";
  if (m.includes("다음 수업 시간 보완")) return "next_class";
  if (/과제로\s*대체|과제로\s*부여/.test(m)) return "homework";
  return "";
}

export function applyClinicFollowupToMemo(
  memo: string,
  plan: ClinicFollowupPlan
): string {
  const parts = (memo || "")
    .split(/\s+\/\s+/)
    .map((s) => s.trim())
    .filter((s) => s && !FOLLOWUP_MEMO_TAGS.includes(s));
  const target = CLINIC_FOLLOWUP_OPTIONS.find((o) => o.key === plan);
  if (target && target.memoTag) {
    return [target.memoTag, ...parts].join(" / ");
  }
  return parts.join(" / ");
}

export function formatClinicFollowupLabel(
  plan: ClinicFollowupPlan,
  makeupDate?: string | null
): string {
  if (plan === "next_class") return "다음 수업 시간 보완";
  if (plan === "before_next_class") return "다음 수업 전 보완";
  if (plan === "homework") return "과제로 대체";
  if (plan === "custom_date") {
    const d = formatKoreanShortDate(makeupDate);
    return d ? `${d} 보완 예정` : "보완 요일 지정";
  }
  return "";
}

const VOCAB_CURRICULUM_ANCHORS: Record<
  string,
  { firstTestDate: string; classDays: number[]; daysPerSession: number }
> = {
  심학2: { firstTestDate: "2026-12-21", classDays: [1, 3], daysPerSession: 3 },
  심학1: { firstTestDate: "2026-12-22", classDays: [2, 4], daysPerSession: 3 },
  심학3: { firstTestDate: "2026-12-22", classDays: [2, 6], daysPerSession: 3 },
  교하1: { firstTestDate: "2026-12-26", classDays: [3, 6], daysPerSession: 3 },
};

// Starting 2027-01-04 (Mon), every regular session advances 5 Days (200 words) per test.
const VOCAB_FIVE_DAY_START_DATE = "2027-01-04";

function padTwo(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Compute the scheduled WordMaster 수능 2000 range (e.g. "워마 Day 04–06", "워마 Day 13–17")
 * for a given class and session date based on the winter-term curriculum cadence:
 * - Through 2027-01-03: 3 Days per session
 * - From 2027-01-04 onward: 5 Days per session
 */
export function getScheduledVocabRange(
  className: string,
  dateIso: string
): { label: string; fromDay: number; toDay: number; sessionIndex: number } | null {
  if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return null;
  const norm = normalizeClassName(className);
  const anchor = VOCAB_CURRICULUM_ANCHORS[norm];
  if (!anchor || dateIso < anchor.firstTestDate) return null;

  const [sy, sm, sd] = anchor.firstTestDate.split("-").map(Number);
  const [ey, em, ed] = dateIso.split("-").map(Number);
  const cur = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));

  let sessionCount = 0;
  let totalDaysBeforeLast = 0;
  let lastStep = anchor.daysPerSession;
  let guard = 0;

  while (cur.getTime() <= end.getTime() && guard < 400) {
    if (anchor.classDays.includes(cur.getUTCDay())) {
      const y = cur.getUTCFullYear();
      const m = padTwo(cur.getUTCMonth() + 1);
      const d = padTwo(cur.getUTCDate());
      const curIso = `${y}-${m}-${d}`;
      const step = curIso >= VOCAB_FIVE_DAY_START_DATE ? 5 : anchor.daysPerSession;
      if (sessionCount > 0) {
        totalDaysBeforeLast += lastStep;
      }
      lastStep = step;
      sessionCount += 1;
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard += 1;
  }

  if (sessionCount <= 0) return null;
  const sessionIndex = sessionCount - 1;
  const rawFrom = totalDaysBeforeLast + 1;
  const fromDay = ((rawFrom - 1) % 50) + 1;
  const toDay = Math.min(50, fromDay + lastStep - 1);
  const label =
    fromDay === toDay
      ? `워마 Day ${padTwo(fromDay)}`
      : `워마 Day ${padTwo(fromDay)}–${padTwo(toDay)}`;
  return { label, fromDay, toDay, sessionIndex };
}

export function parseVocabDayRange(
  text?: string | null
): { fromDay: number; toDay: number } | null {
  if (!text) return null;
  const rangeMatch = text.match(/Day\s*0?(\d{1,2})\s*[~–\-]\s*(?:Day\s*)?0?(\d{1,2})/i);
  if (rangeMatch) {
    const a = Math.max(1, Math.min(50, Number(rangeMatch[1])));
    const b = Math.max(1, Math.min(50, Number(rangeMatch[2])));
    return { fromDay: Math.min(a, b), toDay: Math.max(a, b) };
  }
  const singleMatch = text.match(/Day\s*0?(\d{1,2})/i);
  if (singleMatch) {
    const d = Math.max(1, Math.min(50, Number(singleMatch[1])));
    return { fromDay: d, toDay: d };
  }
  return null;
}

/**
 * Resolve the effective word test / retest range for a daily_record.
 * Prefers explicit DB `vocab_range`, falling back to the class's scheduled curriculum range.
 */
export function resolveRecordVocabRange(
  rec?: Pick<DailyRecord, "class_name" | "record_date" | "vocab_range"> | null
): string {
  if (!rec) return "";
  if (rec.vocab_range && rec.vocab_range.trim()) {
    return rec.vocab_range.trim();
  }
  return getScheduledVocabRange(rec.class_name, rec.record_date)?.label || "";
}

export function buildVocabPrintHref(params: {
  className?: string;
  rangeLabel?: string;
  tier?: "main" | "re1" | "re2";
}): string {
  const sp = new URLSearchParams();
  if (params.className) sp.set("class", normalizeClassName(params.className));
  const parsed = parseVocabDayRange(params.rangeLabel);
  if (parsed) {
    sp.set("from", String(parsed.fromDay));
    sp.set("to", String(parsed.toDay));
  }
  if (params.tier) sp.set("tier", params.tier);
  const qs = sp.toString();
  return qs ? `/admin/vocab-print?${qs}` : "/admin/vocab-print";
}

export type RetestBucket = "needs_schedule" | "pending" | "completed";

export interface RetestStatusMeta {
  bucket: RetestBucket;
  scheduledDate: string | null;
  isSecondAttempt: boolean;
  failedFirstRetest: boolean;
  isScheduledOnDate: boolean;
  isDueTodayPending: boolean;
  isOverdue: boolean;
}

export function isRetestTargetRecord(rec: DailyRecord): boolean {
  if (rec.attendance !== "absent" && rec.vocab_entered === false) return false;
  return Boolean(
    rec.retest_required || (rec.attendance !== "absent" && rec.vocab_score < 90)
  );
}

/**
 * Classify a word-retest daily record into 3 operational buckets:
 * - "needs_schedule": incomplete and missing an active scheduled date (or failed 1st retest without a retest2_date)
 * - "pending": incomplete with a scheduled date (today / overdue / upcoming)
 * - "completed": retest_completed === true
 */
export function getRetestStatusMeta(
  rec: DailyRecord,
  referenceDate: string
): RetestStatusMeta {
  const failedFirstRetest =
    rec.retest_score !== null &&
    rec.retest_score !== undefined &&
    rec.retest_score < 90;

  const hasRetest2 = Boolean(
    (rec.retest2_date && rec.retest2_date.trim()) ||
      (rec.retest2_score !== null && rec.retest2_score !== undefined)
  );
  const isSecondAttempt = failedFirstRetest || hasRetest2;

  let scheduledDate: string | null = null;
  if (rec.retest2_date && rec.retest2_date.trim()) {
    scheduledDate = rec.retest2_date.trim();
  } else if (failedFirstRetest) {
    // Legacy compatibility: if retest_date was already moved forward past record_date to >= referenceDate
    // before retest2_date existed, treat it as the scheduled date; otherwise re-retest needs scheduling.
    if (
      !rec.retest_completed &&
      rec.retest_date &&
      rec.retest_date > rec.record_date &&
      rec.retest_date >= referenceDate
    ) {
      scheduledDate = rec.retest_date.trim();
    } else if (rec.retest_completed && rec.retest_date && rec.retest_date.trim()) {
      scheduledDate = rec.retest_date.trim();
    } else {
      scheduledDate = null;
    }
  } else if (rec.retest_date && rec.retest_date.trim()) {
    scheduledDate = rec.retest_date.trim();
  }

  const bucket: RetestBucket = rec.retest_completed
    ? "completed"
    : !scheduledDate
      ? "needs_schedule"
      : "pending";

  const isDueTodayPending = !rec.retest_completed && scheduledDate === referenceDate;
  const isScheduledOnDate =
    scheduledDate === referenceDate ||
    (rec.retest_completed &&
      ((rec.retest2_date || null) === referenceDate ||
        (!rec.retest2_date && (rec.retest_date || null) === referenceDate)));
  const isOverdue =
    !rec.retest_completed &&
    Boolean(scheduledDate && scheduledDate < referenceDate);

  return {
    bucket,
    scheduledDate,
    isSecondAttempt,
    failedFirstRetest,
    isScheduledOnDate,
    isDueTodayPending,
    isOverdue,
  };
}

export function compareRetestEntries(
  a: { rec: DailyRecord; meta: RetestStatusMeta; studentName: string },
  b: { rec: DailyRecord; meta: RetestStatusMeta; studentName: string },
  referenceDate: string
): number {
  const bucketRank: Record<RetestBucket, number> = {
    needs_schedule: 0,
    pending: 1,
    completed: 2,
  };
  if (bucketRank[a.meta.bucket] !== bucketRank[b.meta.bucket]) {
    return bucketRank[a.meta.bucket] - bucketRank[b.meta.bucket];
  }

  if (a.meta.bucket === "needs_schedule") {
    // Most recent test/absence date first, then class, then name
    return (
      b.rec.record_date.localeCompare(a.rec.record_date) ||
      normalizeClassName(a.rec.class_name).localeCompare(normalizeClassName(b.rec.class_name)) ||
      a.studentName.localeCompare(b.studentName, "ko")
    );
  }

  if (a.meta.bucket === "pending") {
    // Tier 0: Due today (referenceDate), Tier 1: Overdue (most recent missed date first), Tier 2: Upcoming (soonest first)
    const getTier = (d: string | null) => {
      if (!d) return 3;
      if (d === referenceDate) return 0;
      if (d < referenceDate) return 1;
      return 2;
    };
    const ta = getTier(a.meta.scheduledDate);
    const tb = getTier(b.meta.scheduledDate);
    if (ta !== tb) return ta - tb;

    if (ta === 1 && a.meta.scheduledDate && b.meta.scheduledDate) {
      const cmp = b.meta.scheduledDate.localeCompare(a.meta.scheduledDate);
      if (cmp !== 0) return cmp;
    } else if (ta === 2 && a.meta.scheduledDate && b.meta.scheduledDate) {
      const cmp = a.meta.scheduledDate.localeCompare(b.meta.scheduledDate);
      if (cmp !== 0) return cmp;
    }

    return (
      b.rec.record_date.localeCompare(a.rec.record_date) ||
      normalizeClassName(a.rec.class_name).localeCompare(normalizeClassName(b.rec.class_name)) ||
      a.studentName.localeCompare(b.studentName, "ko")
    );
  }

  // completed: most recent test/completion date first
  const dateA = a.meta.scheduledDate || a.rec.record_date;
  const dateB = b.meta.scheduledDate || b.rec.record_date;
  return (
    dateB.localeCompare(dateA) ||
    b.rec.record_date.localeCompare(a.rec.record_date) ||
    a.studentName.localeCompare(b.studentName, "ko")
  );
}

/**
 * Parse various Korean/ISO first-day strings ("2026-12-28", "12/28(월)", "12월 28일", "1/4")
 * into canonical "YYYY-MM-DD" ISO date string.
 */
export function parseFirstDayToIso(
  raw?: string | null,
  referenceDateIso?: string
): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;

  const isoMatch = s.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  const mdMatch = s.match(/(\d{1,2})\s*(?:[/.]|월)\s*(\d{1,2})\s*일?/);
  if (mdMatch) {
    const m = Number(mdMatch[1]);
    const d = Number(mdMatch[2]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      let refY = new Date().getFullYear();
      let refM = new Date().getMonth() + 1;
      if (referenceDateIso && /^\d{4}-\d{2}-\d{2}$/.test(referenceDateIso)) {
        const [ry, rm] = referenceDateIso.split("-").map(Number);
        refY = ry;
        refM = rm;
      }
      let y = refY;
      if (refM >= 11 && m <= 3) y = refY + 1;
      else if (refM <= 2 && m >= 11) y = refY - 1;
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  return null;
}

export function getStudentFirstDayIso(
  stu: Pick<WkStudentRow, "onboarding" | "memo">,
  referenceDateIso?: string
): string | null {
  const fromOb = parseFirstDayToIso(stu.onboarding?.firstDay, referenceDateIso);
  if (fromOb) return fromOb;
  const memo = stu.memo || "";
  const memoMatch = memo.match(/(?:첫\s*등원|첫\s*수업|등원일)\s*[:：]?\s*([0-9./월일\s()-]+)/);
  if (memoMatch) {
    return parseFirstDayToIso(memoMatch[1], referenceDateIso);
  }
  return null;
}

export function getStudentDateStatus(
  stu: Pick<WkStudentRow, "onboarding" | "memo">,
  targetDateIso: string
): {
  status: "before_start" | "first_day" | "active";
  firstDayIso: string | null;
  firstDayLabel: string;
} {
  const firstDayIso = getStudentFirstDayIso(stu, targetDateIso);
  if (!firstDayIso || !/^\d{4}-\d{2}-\d{2}$/.test(targetDateIso)) {
    return { status: "active", firstDayIso: null, firstDayLabel: "" };
  }
  const firstDayLabel = formatKoreanShortDate(firstDayIso);
  if (targetDateIso < firstDayIso) {
    return { status: "before_start", firstDayIso, firstDayLabel };
  }
  if (targetDateIso === firstDayIso) {
    return { status: "first_day", firstDayIso, firstDayLabel };
  }
  return { status: "active", firstDayIso, firstDayLabel };
}

export interface ClassFollowupNoticeItem {
  studentId: string;
  name: string;
  detail: string;
}

export interface ClassFollowupNoticeSummary {
  recordDate: string | null;
  retest: ClassFollowupNoticeItem[];
  clinicMakeup: ClassFollowupNoticeItem[];
  vocabSkipped: ClassFollowupNoticeItem[];
  absent: ClassFollowupNoticeItem[];
  totalCount: number;
  formattedText: string;
}

/**
 * Build a privacy-safe (no raw scores) summary of retest / clinic makeup / absent students
 * for embedding into class homework notices and KakaoTalk announcements.
 */
export function buildClassNoticeFollowupSummary(params: {
  className: string;
  records: DailyRecord[];
  studentNameById: Record<string, string>;
  targetDate?: string | null;
}): ClassFollowupNoticeSummary {
  const { className, records, studentNameById, targetDate } = params;
  const normCls = normalizeClassName(className);
  const classRecs = records.filter(
    (r) =>
      normalizeClassName(r.class_name) === normCls &&
      r.record_date >= CLINIC_FEEDBACK_START_DATE
  );

  // Determine the exact date to summarize: exact targetDate if records exist on it,
  // otherwise the latest record_date on or before targetDate (or overall latest for this class).
  let chosenDate: string | null = null;
  if (targetDate && classRecs.some((r) => r.record_date === targetDate)) {
    chosenDate = targetDate;
  } else if (targetDate) {
    const onOrBefore = classRecs
      .filter((r) => r.record_date <= targetDate)
      .map((r) => r.record_date)
      .sort()
      .reverse();
    chosenDate = onOrBefore[0] || null;
  }
  if (!chosenDate && classRecs.length > 0) {
    chosenDate = [...classRecs].map((r) => r.record_date).sort().reverse()[0] || null;
  }

  const dayRecs = chosenDate
    ? classRecs.filter((r) => r.record_date === chosenDate)
    : [];

  const retest: ClassFollowupNoticeItem[] = [];
  const clinicMakeup: ClassFollowupNoticeItem[] = [];
  const vocabSkipped: ClassFollowupNoticeItem[] = [];
  const absent: ClassFollowupNoticeItem[] = [];

  for (const r of dayRecs) {
    const name = studentNameById[r.student_id];
    if (!name) continue;

    if (r.attendance === "absent") {
      const hasWordMakeup = Boolean(r.retest_required && !r.retest_completed);
      const hasClinicMakeup = Boolean(
        r.clinic_grade === "incomplete" && !r.weekend_completed
      );
      const plan = detectClinicFollowup(r.memo, r.makeup_date);
      const planLabel = formatClinicFollowupLabel(plan, r.makeup_date);
      const extras: string[] = ["복습 영상"];
      if (hasWordMakeup) extras.push("단어 보충");
      if (hasClinicMakeup) extras.push("클리닉·주간테스트 보충");
      const detail =
        extras.length > 1
          ? `${extras.join(" + ")}${planLabel ? ` (${planLabel})` : ""}`
          : "결석 보강(복습 영상 시청)";
      absent.push({
        studentId: r.student_id,
        name,
        detail,
      });
      continue;
    }

    if (isVocabNotTaken(r)) {
      vocabSkipped.push({
        studentId: r.student_id,
        name,
        detail: "다음 수업 누적 응시",
      });
    } else if (r.retest_required && !r.retest_completed) {
      const isSecond =
        r.retest_score !== null && r.retest_score !== undefined && r.retest_score < 90;
      const dt = formatKoreanShortDate(isSecond ? r.retest2_date : r.retest_date);
      retest.push({
        studentId: r.student_id,
        name,
        detail: isSecond
          ? dt
            ? `${dt} 재재시`
            : "재재시 대상"
          : dt
            ? `${dt} 재시험`
            : "재시험 대상",
      });
    }

    if (
      (r.clinic_grade === "incomplete" || r.clinic_grade === "C") &&
      !r.weekend_completed
    ) {
      const plan = detectClinicFollowup(r.memo, r.makeup_date);
      const label = formatClinicFollowupLabel(plan, r.makeup_date);
      clinicMakeup.push({
        studentId: r.student_id,
        name,
        detail: label || "클리닉 보완 필요",
      });
    }
  }

  const byName = (a: ClassFollowupNoticeItem, b: ClassFollowupNoticeItem) =>
    a.name.localeCompare(b.name, "ko");
  retest.sort(byName);
  clinicMakeup.sort(byName);
  vocabSkipped.sort(byName);
  absent.sort(byName);

  const lines: string[] = [];
  if (retest.length > 0) {
    lines.push(
      `• 단어 재시험: ${retest
        .map((x) => (x.detail && x.detail !== "재시험 대상" ? `${x.name}(${x.detail})` : x.name))
        .join(", ")}`
    );
  }
  if (clinicMakeup.length > 0) {
    lines.push(
      `• 클리닉 보완: ${clinicMakeup.map((x) => `${x.name}(${x.detail})`).join(", ")}`
    );
  }
  if (vocabSkipped.length > 0) {
    lines.push(
      `• 단어 미응시(누적 응시): ${vocabSkipped.map((x) => x.name).join(", ")}`
    );
  }
  if (absent.length > 0) {
    const anyFullMakeup = absent.some(
      (x) => x.detail.includes("단어") || x.detail.includes("클리닉")
    );
    lines.push(
      anyFullMakeup
        ? `• 결석 보강(복습 영상 + 단어·클리닉/주간테스트 보충): ${absent.map((x) => x.name).join(", ")}`
        : `• 결석 보강(복습 영상 필수): ${absent.map((x) => x.name).join(", ")}`
    );
  }

  const dateHeader = chosenDate ? ` (${formatKoreanShortDate(chosenDate)} 기준)` : "";
  const formattedText =
    lines.length > 0
      ? `[단어 재시험 · 클리닉 보완 대상자 안내${dateHeader}]\n${lines.join("\n")}`
      : "";

  return {
    recordDate: chosenDate,
    retest,
    clinicMakeup,
    vocabSkipped,
    absent,
    totalCount: retest.length + clinicMakeup.length + vocabSkipped.length + absent.length,
    formattedText,
  };
}

export const CLINIC_GRADE_META: Record<
  ClinicGrade,
  { label: string; shortLabel: string; desc: string; badgeCls: string }
> = {
  A: { label: "A등급", shortLabel: "A", desc: "우수", badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  B: { label: "B등급", shortLabel: "B", desc: "양호", badgeCls: "bg-slate-100 text-slate-800 border-slate-200" },
  C: { label: "C등급", shortLabel: "C", desc: "미흡·보완", badgeCls: "bg-rose-50 text-rose-700 border-rose-200" },
  incomplete: { label: "미완료", shortLabel: "미완료", desc: "보완 필요", badgeCls: "bg-amber-50 text-amber-800 border-amber-300" },
};

export function formatClinicGradeLabel(grade: ClinicGrade): string {
  return CLINIC_GRADE_META[grade]?.label || grade;
}

export function formatClinicGradeShort(grade: ClinicGrade): string {
  return CLINIC_GRADE_META[grade]?.shortLabel || grade;
}

export function formatKoreanPhone(raw?: string | null): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("01")) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10 && digits.startsWith("01")) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return (raw || "").trim();
}

export function extractPhones(text: string): string[] {
  const matches = text.match(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g) || [];
  return Array.from(new Set(matches.map(formatKoreanPhone)));
}

const SKIP_WORDS = new Set([
  "이름", "성명", "학생명", "원생명", "학생", "학부모", "학부모님", "어머님", "아버님", "보호자",
  "심학고", "교하고", "예비고", "신규", "신규생", "재원생", "등록", "연락처", "휴대폰", "전화번호",
  "상담", "안내", "공유", "비고", "메모", "재원", "수강", "영어", "학년", "오늘", "내일", "모레",
  "오늘부터", "내일부터", "문자", "부탁", "선생님", "완료", "등원", "첫수업", "첫등원", "연락",
  "전화", "수강생", "입학", "학원", "데스크", "매니저", "강사",
]);

function isKoreanName(token: string): boolean {
  const t = token.replace(/[^가-힣]/g, "");
  if (t.length < 2 || t.length > 4) return false;
  if (SKIP_WORDS.has(t)) return false;
  if (/^(심학|교하|예비|고등|중등|어머|아버|학부|학생|영어|수학|신규|오늘|내일|수강|문자|부탁|공유)/.test(t)) {
    return false;
  }
  return true;
}

export function makeStudentCode(studentPhone: string, parentPhone: string): string {
  const sDigits = (studentPhone || "").replace(/\D/g, "");
  if (sDigits.length >= 4) return sDigits.slice(-4);
  const pDigits = (parentPhone || "").replace(/\D/g, "");
  if (pDigits.length >= 4) return pDigits.slice(-4);
  return "";
}

function extractFirstDay(text: string): string {
  const dateMatch = text.match(/(\d{1,2}\s*[/.월]\s*\d{1,2}일?(\s*\([월화수목금토일]\))?)/);
  if (dateMatch) return dateMatch[1].replace(/\s+/g, "");
  if (text.includes("오늘")) return "오늘";
  if (text.includes("내일")) return "내일";
  return "";
}

function extractNameFromFirstLine(line: string): string {
  const stripped = line
    .replace(/심학고?\s*예비고?\s*[123]/g, " ")
    .replace(/교하고?\s*예비고?\s*[123]/g, " ")
    .replace(/심학[123]|교하[123]/g, " ")
    .replace(/예비고[123]|고[123]/g, " ")
    .replace(/신규생?|재원생?|학생|영어|수강|등록|오늘부터|내일부터|오늘|내일/g, " ")
    .trim();
  const tok = stripped.split(/[\s,/|:：()[\]]+/).find(isKoreanName);
  return tok ? tok.replace(/[^가-힣]/g, "") : "";
}

function hasClassHint(text: string): boolean {
  return /(심학|교하|예비고|고[123]|gyoha)/i.test(text);
}

export function parseAcaOrKakaoText(
  rawText: string,
  defaultClass = "심학1"
): ParsedCandidate[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const hasTabs = lines.some((l) => l.includes("\t"));
  const commaRows = lines.filter((l) => l.split(",").length >= 2);
  const isTabular = hasTabs || (commaRows.length >= 2 && !lines.some((l) => /^이름\s*[:：]/.test(l)));

  if (isTabular) {
    const matrix = lines.map((l) => (hasTabs ? l.split("\t") : l.split(",")).map((c) => c.trim()));
    const hasHeader = /(이름|학생명|성명|원생명|연락처|휴대폰|학부모|보호자|수강반)/.test(
      matrix[0].join(" ")
    );
    let nameIdx = -1, sPhoneIdx = -1, pPhoneIdx = -1, clsIdx = -1, schIdx = -1, grdIdx = -1, memoIdx = -1;
    if (hasHeader) {
      matrix[0].forEach((h, i) => {
        const k = h.replace(/\s+/g, "");
        if (nameIdx === -1 && /(이름|학생명|성명|원생명)/.test(k)) nameIdx = i;
        else if (/(학부모|보호자|어머니|어머님|부모|모연락|모HP|모휴대)/.test(k)) pPhoneIdx = i;
        else if (/(학생연락|학생HP|학생휴대|원생연락|원생HP|본인|휴대폰|연락처|전화)/.test(k)) {
          if (sPhoneIdx === -1) sPhoneIdx = i;
          else if (pPhoneIdx === -1) pPhoneIdx = i;
        } else if (/(수강반|반명|클래스|^반$)/.test(k)) clsIdx = i;
        else if (/학교/.test(k)) schIdx = i;
        else if (/학년/.test(k)) grdIdx = i;
        else if (/(메모|비고|특이사항)/.test(k)) memoIdx = i;
      });
    }
    const rows = hasHeader ? matrix.slice(1) : matrix;
    const out: ParsedCandidate[] = [];
    rows.forEach((cols, idx) => {
      const joined = cols.join(" ");
      let name = nameIdx >= 0 ? (cols[nameIdx] || "").trim() : "";
      let sPhone = sPhoneIdx >= 0 ? formatKoreanPhone(cols[sPhoneIdx]) : "";
      let pPhone = pPhoneIdx >= 0 ? formatKoreanPhone(cols[pPhoneIdx]) : "";
      const classHint = [clsIdx >= 0 ? cols[clsIdx] : "", schIdx >= 0 ? cols[schIdx] : "", grdIdx >= 0 ? cols[grdIdx] : ""].filter(Boolean).join(" ");
      const memo = memoIdx >= 0 ? (cols[memoIdx] || "").trim() : "";

      if (!name) {
        const found = cols.find((c) => isKoreanName(c));
        if (found) name = found.replace(/[^가-힣]/g, "");
      }
      if (!sPhone && !pPhone) {
        const phones = extractPhones(joined);
        if (phones.length >= 2) { sPhone = phones[0]; pPhone = phones[1]; }
        else if (phones.length === 1) { pPhone = phones[0]; }
      } else if (sPhone && !pPhone) {
        const other = extractPhones(joined).find((p) => p !== sPhone);
        if (other) pPhone = other;
      }

      const class_name = normalizeClassName(classHint || joined, defaultClass);
      if (name && (sPhone || pPhone || (hasHeader && nameIdx >= 0))) {
        out.push({
          tempId: `c-${Date.now()}-${idx}`,
          name,
          class_name,
          student_phone: sPhone,
          parent_phone: pPhone,
          student_code: makeStudentCode(sPhone, pPhone),
          first_day: extractFirstDay(joined),
          memo,
        });
      }
    });
    if (out.length > 0) return out;
  }

  // Freeform KakaoTalk block (full manager notice OR short desk notice without phone numbers)
  const blankSplitBlocks = trimmed.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const nameLabels = trimmed.match(/(?:이름|학생명|성명|원생)\s*[:：]/g) || [];
  let effective: string[];
  if (nameLabels.length > 1) {
    effective = blankSplitBlocks;
  } else if (
    blankSplitBlocks.length === 1 &&
    lines.length >= 2 &&
    lines.every((l) => Boolean(extractNameFromFirstLine(l)) && hasClassHint(l))
  ) {
    // Multiple short one-line desk notices pasted together (e.g. "표다은 심학예비고1\n김민수 교하예비고1")
    effective = lines;
  } else if (blankSplitBlocks.length > 1 && blankSplitBlocks.every((b) => Boolean(extractNameFromFirstLine(b.split(/\r?\n/)[0] || "")))) {
    effective = blankSplitBlocks;
  } else {
    effective = [trimmed];
  }

  const out: ParsedCandidate[] = [];

  effective.forEach((block, idx) => {
    const blockLines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const firstLine = blockLines[0] || "";
    let name = "";

    const labeled = block.match(/(?:이름|학생명|성명|원생명?)\s*[:：]\s*([가-힣]{2,4})/);
    if (labeled?.[1]) {
      name = labeled[1].trim();
    } else {
      const fromFirst = extractNameFromFirstLine(firstLine);
      if (fromFirst) {
        name = fromFirst;
      } else {
        const stuMatch = block.match(/([가-힣]{2,4})\s*학생/);
        if (stuMatch?.[1] && isKoreanName(stuMatch[1])) {
          name = stuMatch[1];
        } else {
          const tok = block.split(/[\s,/|:：()[\]]+/).find(isKoreanName);
          if (tok) name = tok.replace(/[^가-힣]/g, "");
        }
      }
    }

    let sPhone = "";
    let pPhone = "";
    for (const line of blockLines) {
      const phones = extractPhones(line);
      if (!phones.length) continue;
      if (/(학부모|어머|어머니|어머님|모|보호자|아버|부모)/.test(line) && !/(학생|본인)/.test(line)) {
        pPhone = phones[0];
      } else if (/(학생|본인|아이)/.test(line) && !/(학부모|어머|모|보호자)/.test(line)) {
        sPhone = phones[0];
      }
    }
    const allPhones = extractPhones(block);
    if (!sPhone && !pPhone) {
      if (allPhones.length >= 2) { sPhone = allPhones[0]; pPhone = allPhones[1]; }
      else if (allPhones.length === 1) pPhone = allPhones[0];
    } else if (!pPhone) {
      pPhone = allPhones.find((p) => p !== sPhone) || "";
    } else if (!sPhone) {
      sPhone = allPhones.find((p) => p !== pPhone) || "";
    }

    const memoMatch = block.match(/(?:메모|비고|특이사항|참고)\s*[:：]\s*(.+)/);
    const first_day = extractFirstDay(block);
    const class_name = normalizeClassName(block, defaultClass);

    if (name) {
      out.push({
        tempId: `k-${Date.now()}-${idx}`,
        name,
        class_name,
        student_phone: sPhone,
        parent_phone: pPhone,
        student_code: makeStudentCode(sPhone, pPhone),
        first_day,
        memo: memoMatch?.[1]?.trim() || "",
      });
    }
  });
  return out;
}

export function parseExcelBuffer(buf: ArrayBuffer, defaultClass = "심학1"): ParsedCandidate[] {
  const wb = XLSX.read(buf, { type: "array" });
  const name = wb.SheetNames[0];
  if (!name) return [];
  const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[name], { header: 1, defval: "" });
  const tsv = rows
    .filter((r) => Array.isArray(r) && r.some((c) => String(c ?? "").trim() !== ""))
    .map((r) => r.map((c) => String(c ?? "").replace(/\r?\n/g, " ").trim()).join("\t"))
    .join("\n");
  return parseAcaOrKakaoText(tsv, defaultClass);
}

function escVcf(s: string): string {
  return (s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

export function downloadVCard(
  entries: { name: string; class_name?: string | null; student_phone?: string | null; parent_phone?: string | null; memo?: string | null }[],
  filename: string
): number {
  const blocks: string[] = [];
  for (const item of entries) {
    const cls = normalizeClassName(item.class_name);
    const note = [`입시는이쌤 WOONGKEY ENGLISH (${cls})`, item.memo ? `메모: ${item.memo}` : ""].filter(Boolean).join(" / ");
    const sp = formatKoreanPhone(item.student_phone);
    const pp = formatKoreanPhone(item.parent_phone);

    if (sp) {
      const fn = `${cls} ${item.name}`;
      blocks.push(
        [
          "BEGIN:VCARD",
          "VERSION:3.0",
          `FN;CHARSET=UTF-8:${escVcf(fn)}`,
          `N;CHARSET=UTF-8:${escVcf(fn)};;;;`,
          `ORG;CHARSET=UTF-8:입시는이쌤 WOONGKEY ENGLISH;${escVcf(cls)}`,
          `TEL;TYPE=CELL,VOICE:${sp}`,
          `NOTE;CHARSET=UTF-8:${escVcf(`${note} [학생]`)}`,
          `CATEGORIES;CHARSET=UTF-8:입시는이쌤,${escVcf(cls)}`,
          "END:VCARD",
        ].join("\r\n")
      );
    }
    if (pp) {
      const fn = `${cls} ${item.name} 어머님`;
      blocks.push(
        [
          "BEGIN:VCARD",
          "VERSION:3.0",
          `FN;CHARSET=UTF-8:${escVcf(fn)}`,
          `N;CHARSET=UTF-8:${escVcf(fn)};;;;`,
          `ORG;CHARSET=UTF-8:입시는이쌤 WOONGKEY ENGLISH;${escVcf(cls)}`,
          `TEL;TYPE=CELL,VOICE:${pp}`,
          `NOTE;CHARSET=UTF-8:${escVcf(`${note} [학부모]`)}`,
          `CATEGORIES;CHARSET=UTF-8:입시는이쌤,${escVcf(cls)}`,
          "END:VCARD",
        ].join("\r\n")
      );
    }
  }
  if (blocks.length === 0) return 0;
  const blob = new Blob([blocks.join("\r\n") + "\r\n"], { type: "text/vcard;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".vcf") ? filename : `${filename}.vcf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return blocks.length;
}

export function getMonthlyAttendanceCount(
  studentId: string,
  records: DailyRecord[],
  yearMonth: string
): { attended: number; late: number; absent: number; earlyLeave: number; total: number } {
  const mine = records.filter((r) => r.student_id === studentId && r.record_date.startsWith(yearMonth));
  let attended = 0, late = 0, absent = 0, earlyLeave = 0;
  for (const r of mine) {
    if (r.attendance === "present") attended += 1;
    else if (r.attendance === "late") { attended += 1; late += 1; }
    else if (r.attendance === "early_leave") { attended += 1; earlyLeave += 1; }
    else if (r.attendance === "absent") absent += 1;
  }
  return { attended, late, absent, earlyLeave, total: mine.length };
}

export const CLINIC_FEEDBACK_START_DATE = "2026-12-21";

export interface FeedbackOmrSummary {
  examKey: string;
  shortTitle: string; // e.g. '미니모고 1회'
  score: number;
  maxScore: number;
  correctCount: number;
  totalQuestions: number;
  percentage: number;
  classAvgScore: number | null;
  classAvgPct: number | null;
  classRank?: number | null;
  classCount: number;
  wrongTypeCounts: Array<{ type: string; count: number }>;
  wrongNumbers: number[];
}

export function getShortExamLabel(examKey?: string | null, examTitle?: string | null): string {
  if (examKey === "mt-g2-mini-01") return "미니모고 1회";
  if (examKey === "mt-g2-mini-02") return "미니모고 2회";
  const m = (examTitle || "").match(/미니모고\s*(\d+)\s*회/);
  if (m) return `미니모고 ${m[1]}회`;
  if (examKey === "antifreeze-vol1") return "ANTIFREEZE VOL.1";
  return (examTitle || "실전 OMR").replace(/^\[[^\]]+\]\s*/, "").trim();
}

const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];

export function formatKoreanShortDate(isoDate?: string | null): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  const [, mm, dd] = isoDate.split("-").map(Number);
  const d = new Date(`${isoDate}T12:00:00+09:00`);
  const day = WEEKDAYS_KO[d.getDay()] || "";
  return `${mm}/${dd}(${day})`;
}

export function isVocabNotTaken(rec?: DailyRecord | null): boolean {
  if (!rec) return false;
  return /단어장\s*미구매|단어\s*미응시/.test(rec.memo || "");
}

function polishKoreanSentence(raw: string): string {
  let s = raw.trim().replace(/\s+/g, " ");
  if (!s) return "";

  // Fix common shorthand spacing/wording
  s = s
    .replace(/해석시\b/g, "해석 시")
    .replace(/풀이시\b/g, "풀이 시")
    .replace(/독해시\b/g, "독해 시")
    .replace(/어려워해서\s+/g, "다소 어려워하여 ")
    .replace(/헷갈려해서\s+/g, "다소 헷갈려하여 ")
    .replace(/약해서\s+/g, "다소 약하여 ");

  // Exact polished mappings for built-in default preset phrases
  const EXACT_MAP: Record<string, string> = {
    "전 문항 성실히 풀이 및 오답 근거 정리까지 완벽 수행":
      "이전 과제는 전 문항을 성실히 풀고 오답 근거 정리까지 꼼꼼하게 수행해 왔습니다.",
    "지문 구문 표시와 모르는 어휘 정리가 매우 꼼꼼함":
      "지문 구문 표시와 모르는 어휘 정리를 매우 꼼꼼하게 해 왔습니다.",
    "일부 문항 미풀이·채점 누락 — 현장에서 즉시 보완 점검 완료":
      "과제 중 일부 문항의 미풀이·채점 누락이 있어 현장에서 즉시 보완 점검을 완료했습니다.",
    "풀이 완료했으나 오답 근거 파악이 약해 재점검 지도":
      "과제 풀이는 완료했으나 오답 근거 파악이 다소 약해 현장에서 다시 짚어주며 점검했습니다.",
    "과제 미지참/미완료 — 다음 수업 전까지 마무리 후 점검 예정":
      "이전 과제가 미지참/미완료 상태여서 다음 수업 전까지 마무리해 오도록 안내했습니다.",
    "핵심 어법(동사·준동사·관계사) 적용 정확도 우수":
      "핵심 어법(동사·준동사·관계사)을 실제 문항에 적용하는 정확도가 매우 우수했습니다.",
    "핵심 어법 적용 정확도 우수":
      "핵심 어법을 문항에 적용하는 정확도가 매우 우수했습니다.",
    "문장 구조 분석(직독직해) 속도와 정확도가 눈에 띄게 향상됨":
      "문장 구조 분석(직독직해) 속도와 정확도가 눈에 띄게 향상되었습니다.",
    "주제문·선지 소거 근거 파악이 매우 안정적임":
      "주제문 파악과 선지 소거 근거 정리가 매우 안정적이었습니다.",
    "빈칸·순서 등 고난도 유형 근거 찾기 추가 훈련 진행":
      "빈칸·순서 등 고난도 유형에서 정답 근거를 찾는 추가 훈련을 진행했습니다.",
    "어법 개념 흔들림 있어 유사 변형 문항 1:1 재점검 완료":
      "어법 개념이 다소 흔들리는 부분이 있어 유사 변형 문항으로 1:1 재점검을 완료했습니다.",
    "수업 집중도와 필기 태도 우수, 질문 참여도 매우 좋음":
      "수업 집중도와 필기 태도가 우수했으며, 적극적으로 질문하는 참여도도 매우 좋았습니다.",
    "결석·조퇴분 복습 영상 시청 및 필기 보완 확인 완료":
      "결석·조퇴한 회차의 복습 영상 시청과 필기 보완까지 꼼꼼히 마친 것을 확인했습니다.",
  };
  const bare = s.replace(/[.!?]+$/, "").trim();
  if (EXACT_MAP[bare]) return EXACT_MAP[bare];

  // Already ends with polite Korean sentence ending
  if (/(?:습니다|입니다|겠습니다|했습니다|됩니다|였습니다|았습니다|었습니다|어요|아요|해요|네요|세요|군요|예요|에요)[.!?]?$/.test(s)) {
    return /[.!?]$/.test(s) ? s : `${s}.`;
  }

  // Natural coaching transformation for 1:1 첨삭 / 첨삭 shorthand
  if (/1:1\s*첨삭$/.test(bare)) {
    const body = bare.replace(/1:1\s*첨삭$/, "").trim().replace(/[,·]+$/, "").trim();
    if (!body) return "현장에서 1:1 첨삭 지도를 진행했습니다.";
    if (/(?:하여|해서|있어|않아)$/.test(body)) {
      return `${body} 1:1 첨삭으로 꼼꼼히 지도했습니다.`;
    }
    return `${body} 부분은 1:1 첨삭으로 꼼꼼히 짚어주었습니다.`;
  }
  if (/첨삭$/.test(bare)) {
    const body = bare.replace(/첨삭$/, "").trim().replace(/[,·]+$/, "").trim();
    return body ? `${body} 부분을 꼼꼼히 첨삭 지도했습니다.` : "현장에서 꼼꼼히 첨삭 지도했습니다.";
  }

  // Common nominalized / shorthand Korean endings -> polite natural sentences
  if (/예정$/.test(bare)) return `${bare}입니다.`;
  if (/완료$/.test(bare)) return `${bare}했습니다.`;
  if (/진행$/.test(bare)) {
    return /다음|추후|예정/.test(bare) ? `${bare}할 예정입니다.` : `${bare}했습니다.`;
  }
  if (/우수$/.test(bare)) return `${bare}한 모습을 보였습니다.`;
  if (/양호$/.test(bare)) return `${bare}한 편이었습니다.`;
  if (/수행$/.test(bare)) return `${bare}했습니다.`;
  if (/지도$/.test(bare)) return `${bare}했습니다.`;
  if (/점검$/.test(bare)) return `${bare}했습니다.`;
  if (/보완$/.test(bare)) return `${bare}했습니다.`;
  if (/설명$/.test(bare)) return `${bare}을 진행했습니다.`;
  if (/확인$/.test(bare)) return `${bare}했습니다.`;
  if (/정리$/.test(bare)) return `${bare}했습니다.`;
  if (/훈련$/.test(bare)) return `${bare}을 진행했습니다.`;
  if (/연습$/.test(bare)) return `${bare}을 진행했습니다.`;
  if (/풀이$/.test(bare)) return `${bare}를 진행했습니다.`;
  if (/복습$/.test(bare)) return `${bare}을 진행했습니다.`;
  if (/안내$/.test(bare)) return `${bare}했습니다.`;
  if (/필요$/.test(bare)) return `${bare}합니다.`;
  if (/부족$/.test(bare)) return `${bare}한 부분이 있어 현장에서 보완 지도했습니다.`;
  if (/미흡$/.test(bare)) return `${bare}한 부분이 있어 추가 보완을 안내했습니다.`;
  if (/흔들림$/.test(bare)) return `${bare}이 있어 핵심 개념을 다시 잡아주었습니다.`;
  if (/미완료$/.test(bare)) return `${bare} 상태여서 추가 마무리가 필요합니다.`;
  if (/재시험$/.test(bare)) return `${bare}을 진행할 예정입니다.`;

  // Nominalized verb/adjective endings (~함, ~됨, ~임, ~음, ~짐)
  if (/꼼꼼함$/.test(bare)) return bare.replace(/꼼꼼함$/, "꼼꼼했습니다.");
  if (/성실함$/.test(bare)) return bare.replace(/성실함$/, "성실했습니다.");
  if (/적극적임?$/.test(bare)) return bare.replace(/적극적임?$/, "적극적이었습니다.");
  if (/안정적임?$/.test(bare)) return bare.replace(/안정적임?$/, "안정적이었습니다.");
  if (/좋음$/.test(bare)) return bare.replace(/좋음$/, "좋았습니다.");
  if (/많음$/.test(bare)) return bare.replace(/많음$/, "많았습니다.");
  if (/약함$/.test(bare)) return bare.replace(/약함$/, "다소 약한 편이어서 보완 지도했습니다.");
  if (/잘함$/.test(bare)) return bare.replace(/잘함$/, "잘 수행했습니다.");
  if (/어려워함$/.test(bare)) return bare.replace(/어려워함$/, "다소 어려워하여 차근차근 설명해 주었습니다.");
  if (/헷갈려함$/.test(bare)) return bare.replace(/헷갈려함$/, "다소 헷갈려하여 핵심 기준을 다시 짚어주었습니다.");
  if (/향상됨$/.test(bare)) return bare.replace(/향상됨$/, "향상되었습니다.");
  if (/개선됨$/.test(bare)) return bare.replace(/개선됨$/, "개선되었습니다.");
  if (/빨라짐$/.test(bare)) return bare.replace(/빨라짐$/, "빨라졌습니다.");
  if (/좋아짐$/.test(bare)) return bare.replace(/좋아짐$/, "좋아졌습니다.");
  if (/해옴$/.test(bare)) return bare.replace(/해옴$/, "해 왔습니다.");
  if (/보임$/.test(bare)) return bare.replace(/보임$/, "보였습니다.");
  if (/함$/.test(bare)) return bare.replace(/함$/, "했습니다.");
  if (/됨$/.test(bare)) return bare.replace(/됨$/, "되었습니다.");

  // Generic natural wrapper so terse teacher notes still sound polite & complete
  return `현장에서 ${bare} 관련 내용을 꼼꼼히 점검·지도했습니다.`;
}

interface ParsedClinicMemo {
  retestNote: string;         // e.g. "12/23(수) 17:30 수업 전 단어 재시험"
  vocabSkippedNote: string;   // e.g. "단어장 미구매 → 12/23(수) 워마 Day 01–06 (2배 범위) 응시 예정"
  clinicIncompleteNote: string; // e.g. "시간 내에 미완료 후 귀가. 과제로 부여 후 다음 시간에 첨삭 진행."
  clinicHomeworkAssigned: boolean;
  attitudeNotes: string[];
  homeworkNotes: string[];
  clinicNotes: string[];
}

function parseClinicMemo(memoRaw?: string | null): ParsedClinicMemo {
  const result: ParsedClinicMemo = {
    retestNote: "",
    vocabSkippedNote: "",
    clinicIncompleteNote: "",
    clinicHomeworkAssigned: false,
    attitudeNotes: [],
    homeworkNotes: [],
    clinicNotes: [],
  };
  if (!memoRaw || !memoRaw.trim()) return result;

  // Split by " / " or newline, while keeping date slashes like 12/23 intact
  const segments = memoRaw
    .split(/\r?\n|\s+\/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const seg of segments) {
    if (/단어장\s*미구매|단어\s*미응시/.test(seg)) {
      result.vocabSkippedNote = seg;
      continue;
    }
    if (/(단어\s*)?재시험|재시\b/.test(seg) && !/클리닉/.test(seg)) {
      result.retestNote = seg;
      continue;
    }
    if (/^(다음 수업 시간 보완|다음 수업 전 보완|과제로 대체)$/.test(seg)) {
      if (seg === "과제로 대체") {
        result.clinicHomeworkAssigned = true;
      }
      continue;
    }
    // Only route genuine incomplete/makeup/take-home clinic notes to clinicIncompleteNote;
    // regular "1:1 첨삭" comments belong in clinicNotes so they ALWAYS show in parent feedback!
    if (/시간\s*내.*미완료|미완료\s*후\s*귀가|과제로\s*부여|과제로\s*대체|보충\s*(일정|예정|클리닉|진행)/.test(seg)) {
      result.clinicIncompleteNote = result.clinicIncompleteNote
        ? `${result.clinicIncompleteNote} ${seg}`
        : seg;
      if (/과제로\s*부여|과제로\s*대체|과제\s*부여/.test(seg)) {
        result.clinicHomeworkAssigned = true;
      }
      continue;
    }
    if (/집중도|필기\s*태도|질문\s*참여|학습\s*태도|결석·조퇴분/.test(seg)) {
      result.attitudeNotes.push(seg);
      continue;
    }
    if (/전\s*문항\s*성실|구문\s*표시|채점\s*누락|과제\s*미지참|풀이\s*완료했으나/.test(seg)) {
      result.homeworkNotes.push(seg);
      continue;
    }
    result.clinicNotes.push(seg);
  }

  return result;
}

function formatClinicIncompleteNote(note: string, makeupDateStr: string): string {
  const cleaned = note.trim().replace(/\s+/g, " ");
  // Handle common two-sentence teacher pattern cleanly: "시간 내에 미완료 후 귀가. 과제로 부여 후 다음 시간에 첨삭 진행."
  if (/시간\s*내.*미완료.*귀가/.test(cleaned) && /과제로\s*부여|첨삭/.test(cleaned)) {
    const datePart = makeupDateStr ? `(${makeupDateStr})` : "";
    return `금일 클리닉은 시간 내에 마무리하지 못해 우선 귀가하였으며, 남은 분량은 과제로 부여해 다음 시간${datePart}에 첨삭 점검을 진행할 예정입니다.`;
  }
  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => polishKoreanSentence(s))
    .filter(Boolean);
  const joined = sentences.join(" ");
  if (/클리닉/.test(joined)) return joined;
  return `금일 클리닉은 ${joined}`;
}

function formatRetestNote(note: string, vocabScore: number, vocabFailStreak: number): string {
  const cleaned = note.trim().replace(/[.!?]+$/, "");
  const schedulePhrase = /진행|예정|응시/.test(cleaned)
    ? polishKoreanSentence(cleaned)
    : `${cleaned}을 진행할 예정입니다.`;
  if (vocabFailStreak >= 2) {
    return `최근 ${vocabFailStreak}회 연속 1차 단어 점수가 90점 미만(금일 ${vocabScore}점)으로 ${schedulePhrase}`;
  }
  return `1차 단어 테스트는 ${vocabScore}점(90점 미만)으로 ${schedulePhrase}`;
}

function formatVocabSkippedNote(note: string): string {
  if (!note) {
    return `금일은 단어장 미지참으로 단어 테스트를 미응시하여, 다음 수업에 누적 범위를 함께 응시하도록 안내했습니다.`;
  }
  const arrowParts = note.split(/\s*(?:→|->)\s*/).map((s) => s.trim()).filter(Boolean);
  if (arrowParts.length >= 2) {
    const reason = arrowParts[0].replace(/[.!?]+$/, "");
    const plan = arrowParts.slice(1).join(" ").replace(/[.!?]+$/, "");
    const planPolished = /응시\s*예정$/.test(plan)
      ? `${plan.replace(/응시\s*예정$/, "함께 응시하도록 안내했습니다.")}`
      : polishKoreanSentence(plan);
    return `금일은 ${reason}로 단어 테스트를 미응시하여, ${planPolished}`;
  }
  return `금일은 ${polishKoreanSentence(note)}`;
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickVariant<T>(options: T[], seed: number, salt: number): T {
  const idx = Math.abs(seed + salt * 31) % options.length;
  return options[idx];
}

function buildWrongTypeCoachingTip(
  wrongTypeCounts: Array<{ type: string; count: number }>
): string | null {
  if (!wrongTypeCounts || wrongTypeCounts.length === 0) return null;
  const topNames = wrongTypeCounts.slice(0, 3).map((t) => t.type);
  const joined = topNames.join(" ");

  if (/빈칸|함축/.test(joined)) {
    return `특히 [${topNames.slice(0, 2).join(" · ")}] 유형은 지문 속 핵심 재진술(패러프레이징) 단서를 먼저 표시하고 선지를 소거하는 훈련에 집중하겠습니다.`;
  }
  if (/순서|삽입|무관/.test(joined)) {
    return `특히 [${topNames.slice(0, 2).join(" · ")}] 유형은 지시어·연결어와 문장 간 논리적 고리를 표시하며 단락 흐름을 잡는 연습을 집중 보완하겠습니다.`;
  }
  if (/어법|문법/.test(joined)) {
    return `어법 문항은 감으로 고르기보다 문장의 주어·동사 구조와 출제 포인트(준동사·관계사·수일치)를 직접 표시하며 푸는 연습을 강화하겠습니다.`;
  }
  if (/어휘/.test(joined)) {
    return `문맥 어휘 문항은 앞뒤 반의·인과 시그널을 표시해 글의 방향성과 맞지 않는 단어를 가려내는 연습을 이어가겠습니다.`;
  }
  if (/주제|요지|제목|목적|요약/.test(joined)) {
    return `대의파악([${topNames.slice(0, 2).join(" · ")}]) 문항은 첫·끝 문장과 역접 뒤 핵심 주장을 한 줄로 요약한 뒤 선지와 대조하는 습관을 잡아주겠습니다.`;
  }
  return `반복된 오답 유형([${topNames.slice(0, 2).join(" · ")}])은 다음 클리닉에서 정답 근거를 직접 표시하며 1:1로 다시 점검하겠습니다.`;
}

function clinicRank(g: ClinicGrade): number {
  if (g === "A") return 3;
  if (g === "B") return 2;
  if (g === "C") return 1;
  return 0; // incomplete
}

export function buildAutoWeeklyFeedback(params: {
  studentName: string;
  className: string;
  weekLabel: string;
  records: DailyRecord[];
  targetDate?: string;
  baselineDate?: string;
  variantOffset?: number;
  reportUrl?: string;
  omrSummary?: FeedbackOmrSummary | null;
  ignoreCustomOverrides?: boolean;
}): {
  attitude: string;
  diagnosis: string;
  prescription: string;
  fullKakaoText: string;
  latest: DailyRecord | null;
  trendTags: string[];
  isCustomEdited: boolean;
  stats: {
    attendanceStreak: number;
    homeworkStreak: number;
    vocabPassStreak: number;
    clinicAStreak: number;
    vocabDelta: number | null;
    avgVocab: number | null;
    monthlyAttended: number;
    monthNum: number;
  };
} {
  const {
    studentName,
    className,
    weekLabel,
    records,
    targetDate,
    baselineDate = CLINIC_FEEDBACK_START_DATE,
    variantOffset = 0,
    reportUrl,
    omrSummary,
    ignoreCustomOverrides = false,
  } = params;

  // 정규 클리닉 피드백은 baselineDate(2026-12-21) 회차부터 누적 시작 (이전 OT 출결 기록은 비교 대상에서 제외)
  const scopedRecords = baselineDate
    ? records.filter((r) => r.record_date >= baselineDate)
    : [...records];
  const sortedDesc = [...scopedRecords].sort((a, b) => b.record_date.localeCompare(a.record_date));
  const rec =
    (targetDate ? sortedDesc.find((r) => r.record_date === targetDate) : undefined) ||
    sortedDesc.find((r) => r.week_label === weekLabel) ||
    sortedDesc[0] ||
    null;

  const ym = rec ? rec.record_date.slice(0, 7) : new Date().toISOString().slice(0, 7);
  const mNum = Number(ym.split("-")[1] || 12);
  // 월 누적 출석은 당월 전체 기록 기준
  const mStats = rec
    ? getMonthlyAttendanceCount(rec.student_id, records, ym)
    : { attended: 0, late: 0, absent: 0, earlyLeave: 0, total: 0 };

  if (!rec) {
    return {
      attitude: `${studentName} 학생의 ${weekLabel} 출결 기록이 아직 입력되지 않았습니다.`,
      diagnosis: "단어·과제·클리닉 기록 저장 시 자동으로 생성됩니다.",
      prescription: "기록 동기화 후 맞춤 처방 멘트가 표시됩니다.",
      fullKakaoText: "",
      latest: null,
      trendTags: [],
      isCustomEdited: false,
      stats: {
        attendanceStreak: 0,
        homeworkStreak: 0,
        vocabPassStreak: 0,
        clinicAStreak: 0,
        vocabDelta: null,
        avgVocab: null,
        monthlyAttended: 0,
        monthNum: mNum,
      },
    };
  }

  if (rec.attendance !== "absent" && (rec.clinic_entered === false || rec.vocab_entered === false)) {
    const waitingParts: string[] = [];
    if (rec.vocab_entered === false) waitingParts.push("단어 점수");
    if (rec.clinic_entered === false) waitingParts.push("과제·클리닉");
    return {
      attitude: `${studentName} 학생은 ${formatKoreanShortDate(rec.record_date) || weekLabel} 출결(${ATTENDANCE_META[rec.attendance].label})이 저장된 상태입니다.`,
      diagnosis: `${waitingParts.join(" · ")} 입력을 저장하면 학부모 피드백이 자동 완성됩니다.`,
      prescription: "모든 항목 입력 후 맞춤 처방 문구가 생성됩니다.",
      fullKakaoText: "",
      latest: rec,
      trendTags: [],
      isCustomEdited: false,
      stats: {
        attendanceStreak: 0,
        homeworkStreak: 0,
        vocabPassStreak: 0,
        clinicAStreak: 0,
        vocabDelta: null,
        avgVocab: null,
        monthlyAttended: mStats.attended,
        monthNum: mNum,
      },
    };
  }

  // Chronological history up to and including `rec` (only >= baselineDate)
  const historyAsc = [...scopedRecords]
    .filter((r) => r.record_date <= rec.record_date)
    .sort((a, b) => a.record_date.localeCompare(b.record_date));
  const curIdx = historyAsc.findIndex((r) => r.id === rec.id);
  const upToCurrent = curIdx >= 0 ? historyAsc.slice(0, curIdx + 1) : [rec];
  const prevRecords = upToCurrent.slice(0, -1);
  const prev = prevRecords[prevRecords.length - 1] || null;
  const vocabSkipped = isVocabNotTaken(rec);
  const parsedMemo = parseClinicMemo(rec.memo);
  const dateDisplay = formatKoreanShortDate(rec.record_date) || weekLabel;
  const retestDateStr = formatKoreanShortDate(rec.retest_date);
  const retest2DateStr = formatKoreanShortDate(rec.retest2_date);
  const makeupDateStr = formatKoreanShortDate(rec.makeup_date);
  const isFirstRetestFailed = Boolean(
    !vocabSkipped &&
      !rec.retest_completed &&
      rec.retest_score !== null &&
      rec.retest_score !== undefined &&
      rec.retest_score < 90
  );
  const isRetestPending = Boolean(
    !vocabSkipped &&
      !rec.retest_completed &&
      ((rec.attendance !== "absent" && rec.vocab_score < 90) ||
        (rec.attendance === "absent" && rec.retest_required))
  );

  // Consecutive streaks (counting backward from `rec`)
  let attendanceStreak = 0;
  for (let i = upToCurrent.length - 1; i >= 0; i--) {
    if (upToCurrent[i].attendance === "present") attendanceStreak += 1;
    else break;
  }

  const validHomeworkHistory = upToCurrent.filter((r) => r.homework_status !== "none");
  const prevValidHomework =
    [...prevRecords].reverse().find((r) => r.homework_status !== "none") || null;

  let homeworkStreak = 0;
  for (let i = validHomeworkHistory.length - 1; i >= 0; i--) {
    if (validHomeworkHistory[i].homework_status === "done") homeworkStreak += 1;
    else break;
  }

  let homeworkWeakStreak = 0;
  for (let i = validHomeworkHistory.length - 1; i >= 0; i--) {
    if (validHomeworkHistory[i].homework_status !== "done") homeworkWeakStreak += 1;
    else break;
  }

  const validVocabHistory = upToCurrent.filter(
    (r) => r.attendance !== "absent" && !isVocabNotTaken(r)
  );
  let vocabPassStreak = 0;
  for (let i = validVocabHistory.length - 1; i >= 0; i--) {
    if (validVocabHistory[i].vocab_score >= 90) vocabPassStreak += 1;
    else break;
  }

  let vocabFailStreak = 0;
  for (let i = validVocabHistory.length - 1; i >= 0; i--) {
    if (validVocabHistory[i].vocab_score < 90) vocabFailStreak += 1;
    else break;
  }

  let clinicAStreak = 0;
  for (let i = upToCurrent.length - 1; i >= 0; i--) {
    if (upToCurrent[i].clinic_grade === "A") clinicAStreak += 1;
    else break;
  }

  const prevValidVocab =
    [...prevRecords].reverse().find((r) => r.attendance !== "absent" && !isVocabNotTaken(r)) || null;
  const vocabDelta =
    rec.attendance !== "absent" && !vocabSkipped && prevValidVocab
      ? rec.vocab_score - prevValidVocab.vocab_score
      : null;

  const avgVocab =
    validVocabHistory.length > 0
      ? Math.round(
          (validVocabHistory.reduce((acc, r) => acc + r.vocab_score, 0) / validVocabHistory.length) *
            10
        ) / 10
      : null;

  const seed = stableHash(`${studentName}|${rec.record_date}|${weekLabel}`) + variantOffset;
  const trendTags: string[] = [];

  if (attendanceStreak >= 2) trendTags.push(`정상출석 ${attendanceStreak}연속`);
  if (homeworkStreak >= 2) trendTags.push(`과제완수 ${homeworkStreak}연속`);
  if (vocabPassStreak >= 2) trendTags.push(`단어1차통과 ${vocabPassStreak}연속`);
  if (vocabDelta !== null && vocabDelta >= 5) trendTags.push(`단어 +${vocabDelta}점 상승`);
  if (prev && clinicRank(rec.clinic_grade) > clinicRank(prev.clinic_grade)) {
    trendTags.push(
      `클리닉 ${formatClinicGradeShort(prev.clinic_grade)}→${formatClinicGradeShort(rec.clinic_grade)} 상승`
    );
  } else if (clinicAStreak >= 2) {
    trendTags.push(`클리닉 A ${clinicAStreak}연속`);
  }

  // 1. 출결 & 과제 태도 (자연스러운 선생님 코멘트 + 문단별 줄바꿈)
  const attParts: string[] = [];
  if (rec.attendance === "present") {
    if (attendanceStreak >= 3) {
      attParts.push(
        pickVariant(
          [
            `${dateDisplay} 수업에도 지각 없이 정시에 등원해 최근 ${attendanceStreak}회 연속 안정적인 출결 흐름을 잘 지키고 있습니다.`,
            `최근 ${attendanceStreak}회 연속 빠짐없이 정시 출석 중이며, ${dateDisplay} 수업도 차분하고 집중력 있게 참여했습니다.`,
            `${studentName} 학생은 ${dateDisplay} 수업까지 ${attendanceStreak}회 연속 정상 출석하며 성실한 등원 리듬을 유지하고 있습니다.`,
          ],
          seed,
          1
        )
      );
    } else if (attendanceStreak === 2) {
      attParts.push(
        pickVariant(
          [
            `지난 수업에 이어 ${dateDisplay} 수업도 지각 없이 정상 출석해 안정적으로 수업을 따라왔습니다.`,
            `${dateDisplay} 정규 수업에도 지난번과 마찬가지로 정시 등원하여 집중력 있게 임했습니다.`,
          ],
          seed,
          1
        )
      );
    } else if (prev && prev.attendance !== "present") {
      attParts.push(
        `지난 시간 출결 변동(${ATTENDANCE_META[prev.attendance].label}) 이후 ${dateDisplay} 수업에는 정시에 정상 출석해 수업 흐름을 빠르게 되찾았습니다.`
      );
    } else {
      attParts.push(
        pickVariant(
          [
            `${studentName} 학생은 ${dateDisplay} 수업에 정시 출석해 차분하게 수업에 참여했습니다.`,
            `${dateDisplay} 정규 수업에 정상 등원하여 전반적으로 안정된 태도로 수업을 소화했습니다.`,
          ],
          seed,
          1
        )
      );
    }
  } else if (rec.attendance === "late") {
    attParts.push(
      prev?.attendance === "late"
        ? `지난 회차에 이어 ${dateDisplay} 수업에도 다소 늦게 등원했으나, 입실 후에는 빠르게 수업에 합류하도록 챙겼습니다.`
        : `${studentName} 학생은 ${dateDisplay} 수업에 다소 지각 등원했으나, 놓친 앞부분 내용은 현장에서 바로 보완 안내했습니다.`
    );
  } else if (rec.attendance === "early_leave") {
    attParts.push(
      `${studentName} 학생은 ${dateDisplay} 수업 중 조퇴하여, 후반부 진도는 복습 영상으로 빈틈없이 보완하도록 안내했습니다.`
    );
  } else {
    attParts.push(
      `${studentName} 학생은 ${dateDisplay} 정규 수업에 결석하여, 진도 공백이 생기지 않도록 복습 영상과 보충 일정을 별도로 챙기고 있습니다.`
    );
  }

  if (rec.attendance !== "absent") {
    if (parsedMemo.homeworkNotes.length > 0) {
      attParts.push(parsedMemo.homeworkNotes.map(polishKoreanSentence).join(" "));
    } else if (rec.homework_status === "none") {
      attParts.push(`이번 회차는 별도 이전 과제가 없어 현장 수업 내용과 실전 점검에 온전히 집중했습니다.`);
    } else if (rec.homework_status === "done") {
      if (homeworkStreak >= 3) {
        attParts.push(
          pickVariant(
            [
              `이전 수업 과제도 ${homeworkStreak}회 연속 빠짐없이 해 오면서 수업 내용 흡수 속도가 한층 좋아졌습니다.`,
              `벌써 ${homeworkStreak}회 연속 과제를 깔끔하게 마무리해 오고 있어 자기주도 학습 습관이 잘 잡혀가고 있습니다.`,
            ],
            seed,
            2
          )
        );
      } else if (homeworkStreak === 2) {
        attParts.push(
          `지난 시간에 이어 이전 수업 과제도 빈틈없이 완료해 와서 복습 흐름이 자연스럽게 이어졌습니다.`
        );
      } else if (prevValidHomework && prevValidHomework.homework_status !== "done") {
        attParts.push(
          `특히 지난 회차 다소 아쉬웠던 과제 수행이 이번에는 100% 완료로 눈에 띄게 좋아졌습니다.`
        );
      } else {
        attParts.push(
          pickVariant(
            [
              `이전 수업 과제도 꼼꼼히 마무리해 와서 수업 준비 상태가 좋았습니다.`,
              `부여된 과제를 성실하게 해 온 덕분에 현장 점검이 매끄럽게 진행되었습니다.`,
            ],
            seed,
            2
          )
        );
      }
    } else if (rec.homework_status === "partial") {
      attParts.push(
        homeworkWeakStreak >= 2
          ? `이전 수업 과제가 최근 ${homeworkWeakStreak}회 연속 일부 덜 마무리된 상태로 와서, 가정 내 과제 분량 배분과 풀이 점검이 조금 더 필요한 상황입니다.`
          : `이전 수업 과제는 일부 덜 풀린 문항이 있어 현장에서 부족한 부분을 바로 확인하고 보완 지도했습니다.`
      );
    } else {
      attParts.push(
        homeworkWeakStreak >= 2
          ? `이전 수업 과제 미제출이 이어지고 있어, 밀린 분량이 쌓이지 않도록 별도 점검을 통해 끝까지 마무리시키려 합니다.`
          : `이번 회차 이전 수업 과제가 미제출 상태여서, 누락된 분량을 반드시 마무리해 오도록 안내했습니다.`
      );
    }
  }

  if (parsedMemo.attitudeNotes.length > 0) {
    attParts.push(parsedMemo.attitudeNotes.map(polishKoreanSentence).join(" "));
  }

  // 2. 단어 · 실전 OMR · 클리닉 정밀 진단 (실제 데이터 기반 분석 + 문단 줄바꿈)
  const diagParts: string[] = [];
  if (rec.attendance !== "absent") {
    if (vocabSkipped) {
      diagParts.push(formatVocabSkippedNote(parsedMemo.vocabSkippedNote));
    } else if (rec.vocab_score >= 90) {
      if (prevValidVocab && prevValidVocab.vocab_score < 90) {
        diagParts.push(
          `단어 테스트는 직전 회차(${prevValidVocab.vocab_score}점)의 아쉬움을 딛고 이번에는 1차에서 바로 ${rec.vocab_score}점으로 끌어올리며 깔끔하게 통과했습니다.`
        );
      } else if (vocabPassStreak >= 3) {
        diagParts.push(
          pickVariant(
            [
              `단어 테스트는 오늘도 ${rec.vocab_score}점을 기록하며 최근 ${vocabPassStreak}회 연속 1차 통과(평균 ${avgVocab}점) 흐름을 탄탄하게 이어가고 있습니다.`,
              `어휘 관리가 매우 안정적입니다. 이번에도 1차 ${rec.vocab_score}점으로 여유 있게 통과하며 ${vocabPassStreak}회 연속 합격 페이스를 유지했습니다.`,
            ],
            seed,
            3
          )
        );
      } else if (vocabDelta !== null && vocabDelta >= 5) {
        diagParts.push(
          `단어 테스트는 직전보다 ${vocabDelta}점 오른 ${rec.vocab_score}점으로 1차 통과하며 암기 정확도가 한층 올라왔습니다.`
        );
      } else if (vocabPassStreak === 2) {
        diagParts.push(
          `단어 테스트도 지난번(${prevValidVocab?.vocab_score}점)에 이어 오늘 ${rec.vocab_score}점으로 2회 연속 1차 통과했습니다.`
        );
      } else {
        diagParts.push(
          `단어 테스트는 1차 ${rec.vocab_score}점으로 통과 기준(90점)을 안정적으로 넘겼습니다.`
        );
      }
    } else if (rec.retest_completed) {
      if (rec.retest2_score !== null && rec.retest2_score !== undefined && rec.retest2_score >= 90) {
        diagParts.push(
          `단어 테스트는 1차(${rec.vocab_score}점)와 재시험(${rec.retest_score ?? "-"}점)에서 기준에 조금 못 미쳤으나, 끝까지 포기하지 않고 재재시험에서 ${rec.retest2_score}점으로 통과 완료했습니다.`
        );
      } else if (rec.retest_score !== null && rec.retest_score >= 90) {
        const repeatPrefix =
          vocabFailStreak >= 2
            ? `최근 ${vocabFailStreak}회 연속 1차 단어 점수가 90점에 못 미쳤지만(금일 ${rec.vocab_score}점), `
            : `단어 테스트는 1차 ${rec.vocab_score}점으로 아쉽게 기준에 못 미쳤지만, `;
        diagParts.push(`${repeatPrefix}재시험에서 ${rec.retest_score}점을 받아 확실하게 통과 완료했습니다.`);
      } else {
        const reason = rec.retest_reason?.trim()
          ? `(${rec.retest_reason.trim()})`
          : "(오답 집중 정리로 보완)";
        diagParts.push(
          `단어 테스트는 1차 ${rec.vocab_score}점 이후 재시험(${rec.retest2_score ?? rec.retest_score ?? "-"}점) 및 추가 보완 조치${reason}를 마치고 완료 처리했습니다.`
        );
      }
    } else if (isFirstRetestFailed) {
      diagParts.push(
        retest2DateStr
          ? `단어 테스트는 1차(${rec.vocab_score}점) 이후 재시험을 진행하였으나 ${rec.retest_score}점으로 통과 기준(90점)에 미치지 못하여, ${retest2DateStr}에 재재시험을 진행할 예정입니다.`
          : `단어 테스트는 1차(${rec.vocab_score}점) 이후 재시험을 진행하였으나 ${rec.retest_score}점으로 통과 기준(90점)에 미치지 못하여 재재시험을 진행할 예정입니다.`
      );
    } else {
      if (parsedMemo.retestNote) {
        diagParts.push(formatRetestNote(parsedMemo.retestNote, rec.vocab_score, vocabFailStreak));
      } else if (vocabFailStreak >= 2) {
        diagParts.push(
          retestDateStr
            ? `단어 테스트가 최근 ${vocabFailStreak}회 연속 90점 미만(금일 ${rec.vocab_score}점)으로 나와, ${retestDateStr} 재시험과 함께 평소 암기 방식을 같이 점검할 예정입니다.`
            : `단어 테스트가 최근 ${vocabFailStreak}회 연속 90점 미만(금일 ${rec.vocab_score}점)으로 나와, 재시험과 함께 암기 루틴을 다시 잡아줄 예정입니다.`
        );
      } else {
        diagParts.push(
          retestDateStr
            ? `단어 테스트는 1차 ${rec.vocab_score}점으로 통과 기준(90점)에 조금 못 미쳐, ${retestDateStr}에 재시험을 진행할 예정입니다.`
            : `단어 테스트는 1차 ${rec.vocab_score}점으로 통과 기준(90점)에 조금 못 미쳐 재시험을 진행할 예정입니다.`
        );
      }
    }
  }

  const prevGrade = prev?.clinic_grade || null;
  const hasSpecificClinicNotes = parsedMemo.clinicNotes.length > 0;
  const polishedClinicNotes = parsedMemo.clinicNotes.map(polishKoreanSentence).join(" ");

  if (rec.attendance === "absent") {
    const absentMakeups: string[] = [];
    if (isFirstRetestFailed) {
      absentMakeups.push(
        retest2DateStr
          ? `단어 재시험(${rec.retest_score}점 미통과 → ${retest2DateStr} 재재시험)`
          : `단어 재시험(${rec.retest_score}점 미통과 → 재재시험)`
      );
    } else if (rec.retest_required && !rec.retest_completed) {
      absentMakeups.push(
        retestDateStr ? `단어 시험 보충(${retestDateStr})` : "단어 시험 보충"
      );
    }
    if (rec.clinic_grade === "incomplete" && !rec.weekend_completed) {
      const plan = detectClinicFollowup(rec.memo, rec.makeup_date);
      const planLabel = formatClinicFollowupLabel(plan, rec.makeup_date);
      absentMakeups.push(
        planLabel
          ? `클리닉·주간테스트 보충(${planLabel})`
          : "클리닉·주간테스트 보충"
      );
    }
    diagParts.push(
      absentMakeups.length > 0
        ? `결석으로 인해 해당 회차 단어 테스트와 클리닉(주간테스트)을 응시하지 못해, 복습 영상 시청과 함께 ${absentMakeups.join(" 및 ")}을 진행할 예정입니다.`
        : `결석으로 인해 해당 회차 단어 테스트 및 현장 클리닉은 미응시 상태이며, 복습 영상으로 진도를 보완하도록 안내했습니다.`
    );
    if (hasSpecificClinicNotes) diagParts.push(polishedClinicNotes);
  } else if (rec.clinic_grade === "A") {
    if (hasSpecificClinicNotes) {
      diagParts.push(`클리닉은 A등급(우수)을 받았습니다. ${polishedClinicNotes}`);
    } else if (clinicAStreak >= 2) {
      diagParts.push(
        `클리닉에서도 ${clinicAStreak}회 연속 A등급(우수)을 유지하며 핵심 구문과 오답 근거를 정확히 짚어내고 있습니다.`
      );
    } else if (prevGrade && clinicRank("A") > clinicRank(prevGrade)) {
      diagParts.push(
        `클리닉 성취도가 직전 ${formatClinicGradeLabel(prevGrade)}에서 이번 A등급(우수)으로 올라서며 문제 해결 정확도가 뚜렷하게 좋아졌습니다.`
      );
    } else {
      diagParts.push(
        `클리닉은 A등급(우수)으로, 수업에서 다룬 핵심 개념과 구문 포인트를 실전 문항에 잘 적용했습니다.`
      );
    }
  } else if (rec.clinic_grade === "B") {
    if (hasSpecificClinicNotes) {
      diagParts.push(`클리닉은 B등급(양호)을 기록했습니다. ${polishedClinicNotes}`);
    } else if (prevGrade === "C" || prevGrade === "incomplete") {
      diagParts.push(
        `클리닉 성취도가 직전 ${formatClinicGradeLabel(prevGrade)}에서 B등급(양호)으로 올라오며 기본 문항 안정감이 좋아지고 있습니다.`
      );
    } else if (prevGrade === "A") {
      diagParts.push(
        `클리닉은 직전 A등급에서 이번에는 B등급(양호)으로 다소 내려와, 헷갈렸던 변형 선지의 근거를 현장에서 다시 정리했습니다.`
      );
    } else {
      diagParts.push(
        `클리닉은 B등급(양호)으로 기본 이해는 안정적인 편이며, 까다로운 오답 선지를 소거하는 정확도를 한 단계 더 끌어올리고 있습니다.`
      );
    }
  } else if (rec.clinic_grade === "incomplete") {
    if (parsedMemo.clinicIncompleteNote) {
      diagParts.push(formatClinicIncompleteNote(parsedMemo.clinicIncompleteNote, makeupDateStr));
    } else {
      diagParts.push(
        prevGrade === "incomplete"
          ? `클리닉이 직전에 이어 이번에도 시간 내 완료되지 않아, 남은 문항과 오답 정리에 대한 보완 점검이 필요합니다.`
          : `클리닉은 시간 내 모두 끝내지 못해(미완료) 남은 분량과 오답 정리에 대한 추가 점검이 필요합니다.`
      );
    }
    if (hasSpecificClinicNotes) diagParts.push(polishedClinicNotes);
  } else {
    if (parsedMemo.clinicIncompleteNote) {
      diagParts.push(
        `클리닉은 C등급(미흡)으로, ${formatClinicIncompleteNote(parsedMemo.clinicIncompleteNote, makeupDateStr)}`
      );
    } else if (hasSpecificClinicNotes) {
      diagParts.push(`클리닉은 C등급(미흡)을 기록했습니다. ${polishedClinicNotes}`);
    } else {
      diagParts.push(
        prevGrade === "C"
          ? `클리닉이 직전에 이어 C등급(미흡)으로 나타나 취약 유형에 대한 1:1 집중 보완이 필요한 상태입니다.`
          : `클리닉은 C등급(미흡)으로, 헷갈렸던 핵심 개념과 오답 문항에 대한 추가 보충 점검이 필요합니다.`
      );
    }
  }

  // OMR 실전 풀이 분석 (반 평균 대비 위치 + 오답 유형 집중도 분석)
  let omrDiffFromAvg: number | null = null;
  if (omrSummary) {
    omrDiffFromAvg =
      omrSummary.classAvgScore !== null
        ? Number((omrSummary.score - omrSummary.classAvgScore).toFixed(1))
        : null;
    const rankStr =
      omrSummary.classRank != null && omrSummary.classCount > 0
        ? `반 ${omrSummary.classRank}등/${omrSummary.classCount}명`
        : "";
    const avgStr =
      omrSummary.classAvgScore !== null
        ? `반 평균 ${omrSummary.classAvgScore}점`
        : "";
    const metaJoin = [rankStr, avgStr].filter(Boolean).join(" · ");
    const topTypes = omrSummary.wrongTypeCounts
      .slice(0, 3)
      .map((t) => `${t.type}${t.count > 1 ? `(${t.count})` : ""}`)
      .join(", ");

    let positionAnalysis = "";
    if (omrSummary.wrongTypeCounts.length === 0) {
      positionAnalysis = `전 문항을 실수 없이 정확히 풀어내며 아주 훌륭한 실전 감각을 보여주었습니다.`;
    } else if (omrDiffFromAvg !== null && omrDiffFromAvg >= 3) {
      positionAnalysis = `반 평균을 웃도는 안정적인 상위권 흐름이며, 오답은 주로 [${topTypes}]에서 나왔습니다.`;
    } else if (omrDiffFromAvg !== null && omrDiffFromAvg <= -3) {
      positionAnalysis = `반 평균에 비해 다소 아쉬운 점수이지만, 오답이 [${topTypes}] 유형에 집중되어 있어 이 부분만 잡아주면 빠르게 반등할 수 있습니다.`;
    } else {
      positionAnalysis = `반 평균과 비슷한 수준에서 안정적으로 따라가고 있으며, 주로 [${topTypes}] 유형에서 오답이 발생했습니다.`;
    }

    diagParts.push(
      `${omrSummary.shortTitle} 실전 풀이는 ${omrSummary.score}/${omrSummary.maxScore}점(${omrSummary.correctCount}/${omrSummary.totalQuestions}문항${metaJoin ? ` · ${metaJoin}` : ""})을 기록했습니다. ${positionAnalysis}`
    );
  }

  // 학생별 교차 신호 종합 해석 (어휘 vs 독해/클리닉/과제의 상관관계를 자연스럽게 한 줄 정리)
  if (rec.attendance !== "absent" && !vocabSkipped) {
    const strongVocab = rec.vocab_score >= 90;
    const weakVocab = rec.vocab_score < 90 && !rec.retest_completed;
    const strongClinicOrOmr =
      rec.clinic_grade === "A" || (omrDiffFromAvg !== null && omrDiffFromAvg >= 2);
    const weakOmr =
      omrSummary !== null &&
      omrSummary !== undefined &&
      ((omrDiffFromAvg !== null && omrDiffFromAvg <= -2) ||
        omrSummary.wrongTypeCounts.some((t) => t.count >= 2));
    const weakHw = rec.homework_status === "partial" || rec.homework_status === "missing";

    if (strongVocab && weakOmr && omrSummary) {
      const topType = omrSummary.wrongTypeCounts[0]?.type;
      diagParts.push(
        topType
          ? `어휘 기반은 잘 받쳐주고 있는 편이라, 실전 독해에서 '${topType}'처럼 지문 논리를 끝까지 따라가야 하는 유형만 집중 훈련하면 점수가 한층 안정될 것입니다.`
          : `어휘 기반은 탄탄히 잡혀 있어, 실전 독해에서 오답 선지를 걸러내는 연습만 더해지면 성적이 바로 올라올 상태입니다.`
      );
    } else if (weakVocab && strongClinicOrOmr) {
      diagParts.push(
        `수업 이해도와 문제 풀이 감각은 좋은 편인데 어휘 암기에서 점수가 아쉽게 빠지고 있어, 어휘만 안정되면 전체 완성도가 크게 올라갈 수 있습니다.`
      );
    } else if (weakHw && (weakVocab || rec.clinic_grade === "C" || rec.clinic_grade === "incomplete")) {
      diagParts.push(
        `이번 회차는 과제 완성도가 다소 떨어지면서 단어와 클리닉 흐름까지 함께 흔들린 모습이어서, 다음 주에는 등원 전 기본 루틴부터 차근히 다시 잡아주려 합니다.`
      );
    }
  }

  // 3. 다음 회차 처방 & 가정 협조 (실제 취약 유형·보충 일정 맞춤 + 줄바꿈)
  const followupPlan = detectClinicFollowup(rec.memo, rec.makeup_date);
  const hasClinicMakeup =
    rec.clinic_grade === "incomplete" ||
    rec.clinic_grade === "C" ||
    rec.homework_status === "partial" ||
    rec.homework_status === "missing";
  const needsMakeup =
    hasClinicMakeup || isRetestPending || rec.attendance === "absent";

  const prescParts: string[] = [];
  if (needsMakeup) {
    if (rec.weekend_completed && !isRetestPending) {
      prescParts.push(
        `이번 회차 보완이 필요했던 항목들은 추가 점검을 통해 모두 마무리 완료했습니다.`
      );
    } else {
      if (isFirstRetestFailed) {
        prescParts.push(
          retest2DateStr
            ? `${retest2DateStr} 재재시험에서는 반드시 90점 이상으로 통과할 수 있도록, 1차와 재시험에서 반복해서 틀린 어휘 위주로 다시 점검하겠습니다.`
            : `예정된 재재시험에서는 반드시 90점 이상으로 통과할 수 있도록, 반복해서 틀린 핵심 어휘부터 집중적으로 점검하겠습니다.`
        );
      }

      if (hasClinicMakeup && !rec.weekend_completed) {
        if (followupPlan === "homework" || parsedMemo.clinicHomeworkAssigned) {
          prescParts.push(
            `마무리하지 못한 클리닉 분량은 과제로 대체 부여했으며, 다음 등원 시 1:1 첨삭으로 빠짐없이 확인하겠습니다.`
          );
        } else if (followupPlan === "before_next_class") {
          prescParts.push(
            `다음 수업 시작 전 일찍 등원하여 미완료 클리닉과 취약 오답을 함께 마무리하도록 지도하겠습니다.`
          );
        } else if (followupPlan === "next_class") {
          prescParts.push(
            `미완료된 클리닉 분량은 다음 정규 수업 시간에 이어서 보완 점검하겠습니다.`
          );
        } else if (makeupDateStr) {
          prescParts.push(
            `${makeupDateStr} 보완 일정에 미완료 클리닉과 오답 점검을 끝까지 마무리하겠습니다.`
          );
        } else if (rec.attendance === "absent") {
          prescParts.push(
            `결석한 회차의 복습 영상과 클리닉·주간테스트 보충까지 누락 없이 채우고 다음 진도로 넘어가겠습니다.`
          );
        } else {
          prescParts.push(
            `부족했던 클리닉 분량이 누적되지 않도록 다음 회차 점검에서 1:1로 다시 확인하겠습니다.`
          );
        }
      } else if (isRetestPending && !isFirstRetestFailed) {
        prescParts.push(
          retestDateStr
            ? `${retestDateStr} 재시험에서 90점 이상 확실히 통과할 수 있도록 틀린 단어 위주로 다시 점검하겠습니다.`
            : `예정된 단어 재시험에서 90점 이상 통과할 수 있도록 취약 어휘를 집중 점검하겠습니다.`
        );
      }
    }
  } else if (vocabPassStreak >= 2 && homeworkStreak >= 2) {
    prescParts.push(
      pickVariant(
        [
          `출결·과제·단어 모두 아주 좋은 페이스를 이어가고 있습니다. 이 흐름 그대로 고난도 유형의 정답 근거를 정교하게 찾는 연습을 더해보겠습니다.`,
          `학습 리듬이 매우 안정적으로 잡혀 있습니다. 다음 주에는 실전 시간 관리와 까다로운 선지 판단력을 한 단계 더 끌어올리겠습니다.`,
        ],
        seed,
        5
      )
    );
  } else {
    prescParts.push(
      `전반적으로 안정적인 흐름을 잘 만들어가고 있습니다. 다음 회차에서도 어휘 암기와 오답 근거 정리 습관을 꾸준히 이어가도록 지도하겠습니다.`
    );
  }

  // OMR 오답 유형 맞춤 코칭 한 줄 추가
  if (omrSummary && omrSummary.wrongTypeCounts.length > 0) {
    const typeTip = buildWrongTypeCoachingTip(omrSummary.wrongTypeCounts);
    if (typeTip) prescParts.push(typeTip);
  }

  // 학생 현재 상황에 맞춘 자연스러운 가정 협조 (복붙 방지)
  if (vocabSkipped) {
    prescParts.push(
      `가정에서도 다음 회차 누적 단어 범위 암기가 차질 없이 준비되도록 한 번만 가볍게 챙겨주시면 감사하겠습니다.`
    );
  } else if (isFirstRetestFailed) {
    prescParts.push(
      `가정에서도 재재시험 전까지 오답 단어 위주로 한 번씩 가볍게 확인해 주시면 학생이 자신감을 되찾는 데 큰 도움이 됩니다.`
    );
  } else if (isRetestPending) {
    prescParts.push(
      `등원 전날 틀렸던 단어만 10분 정도 한 번 더 훑고 올 수 있도록 가정에서도 가볍게 챙겨주시면 큰 힘이 됩니다.`
    );
  } else if (rec.attendance === "absent") {
    prescParts.push(
      `가정에서는 다음 등원 전까지 복습 영상 시청과 필기가 잘 마무리되었는지 한 번만 확인해 주시면 감사하겠습니다.`
    );
  } else if (rec.homework_status === "partial" || rec.homework_status === "missing") {
    prescParts.push(
      `이번 주에는 등원 전날 과제 풀이와 채점이 마무리되었는지 한 번만 함께 체크해 주시면 큰 도움이 됩니다.`
    );
  } else {
    prescParts.push(
      pickVariant(
        [
          `지금처럼 꾸준히 해 나가면 실력이 차곡차곡 쌓일 시기입니다. 가정에서도 노력하고 있는 부분에 따뜻한 격려 한마디 부탁드립니다.`,
          `좋은 학습 흐름을 잘 지키고 있으니, 가정에서도 등원 전 가벼운 복습 습관만 응원해 주시면 감사하겠습니다.`,
        ],
        seed,
        6
      )
    );
  }

  const autoAttitude = attParts.join("\n\n");
  const autoDiagnosis = diagParts.join("\n\n");
  const autoPrescription = prescParts.join("\n\n");

  const hasCustomAttitude = !ignoreCustomOverrides && Boolean(rec.feedback_attitude?.trim());
  const hasCustomDiagnosis = !ignoreCustomOverrides && Boolean(rec.feedback_diagnosis?.trim());
  const hasCustomPrescription = !ignoreCustomOverrides && Boolean(rec.feedback_prescription?.trim());
  const isCustomEdited = Boolean(
    rec.feedback_attitude?.trim() ||
      rec.feedback_diagnosis?.trim() ||
      rec.feedback_prescription?.trim()
  );

  const attitude = hasCustomAttitude ? rec.feedback_attitude!.trim() : autoAttitude;
  const diagnosis = hasCustomDiagnosis ? rec.feedback_diagnosis!.trim() : autoDiagnosis;
  const prescription = hasCustomPrescription ? rec.feedback_prescription!.trim() : autoPrescription;

  const vocabLine = vocabSkipped
    ? `미응시 (다음 수업 누적 범위 응시)`
    : rec.attendance === "absent"
    ? isFirstRetestFailed
      ? `결석 미응시 → 재시 ${rec.retest_score}점 미통과 (${retest2DateStr ? `${retest2DateStr} 재재시 예정` : "재재시 예정"})`
      : rec.retest_completed
      ? `결석 보충 완료 (${rec.retest2_score ?? rec.retest_score ?? "-"}점)`
      : retestDateStr
      ? `결석 미응시 (${retestDateStr} 보충 예정)`
      : `결석 미응시 (보충 예정)`
    : rec.vocab_score >= 90
    ? `${rec.vocab_score}점 (1차 통과${vocabPassStreak >= 2 ? ` · ${vocabPassStreak}연속` : ""})`
    : rec.retest_completed
    ? rec.retest2_score !== null && rec.retest2_score !== undefined
      ? `1차 ${rec.vocab_score}점 → 재시 ${rec.retest_score ?? "-"}점 → 재재시 ${rec.retest2_score}점 완료`
      : `1차 ${rec.vocab_score}점 → 재시 ${rec.retest_score ?? "-"}점 완료${rec.retest_reason ? ` (${rec.retest_reason})` : ""}`
    : isFirstRetestFailed
    ? `1차 ${rec.vocab_score}점 → 재시 ${rec.retest_score}점 미통과 (${retest2DateStr ? `${retest2DateStr} 재재시 예정` : "재재시 예정"})`
    : retestDateStr
    ? `1차 ${rec.vocab_score}점 (재시 예정 · ${retestDateStr})`
    : `1차 ${rec.vocab_score}점 (재시 미완료)`;

  const omrLines = omrSummary
    ? [
        `• ${omrSummary.shortTitle}: ${omrSummary.score}/${omrSummary.maxScore}점 (${omrSummary.correctCount}/${omrSummary.totalQuestions}문항${
          omrSummary.classRank != null && omrSummary.classCount > 0
            ? ` · 반 ${omrSummary.classRank}등/${omrSummary.classCount}명`
            : ""
        }${omrSummary.classAvgScore !== null ? ` · 반 평균 ${omrSummary.classAvgScore}점` : ""})`,
        ...(omrSummary.wrongTypeCounts.length > 0
          ? [
              `• 오답 유형: ${omrSummary.wrongTypeCounts
                .map((t) => `${t.type}(${t.count})`)
                .join(" · ")}`,
            ]
          : []),
      ]
    : [];

  const hwLabel =
    rec.homework_status === "none"
      ? "없음"
      : `${HOMEWORK_META[rec.homework_status].label}${homeworkStreak >= 2 ? ` (${homeworkStreak}연속)` : ""}`;
  const followupLabel = formatClinicFollowupLabel(followupPlan, rec.makeup_date);
  const clinicLabel =
    rec.attendance === "absent" && rec.clinic_grade === "incomplete"
      ? followupLabel
        ? `결석 보충 (${followupLabel})`
        : `결석 보충 예정`
      : (rec.clinic_grade === "incomplete" || rec.clinic_grade === "C") && followupLabel
        ? `${formatClinicGradeLabel(rec.clinic_grade)} (${followupLabel})`
        : `${formatClinicGradeLabel(rec.clinic_grade)} (${CLINIC_GRADE_META[rec.clinic_grade].desc})`;

  const lines = [
    `[입시는이쌤 · 김웅기 영어] ${studentName} 학생 ${dateDisplay} 클리닉 피드백`,
    ``,
    `■ ${dateDisplay} 학습 현황 (${className})`,
    `• 출결: ${ATTENDANCE_META[rec.attendance].label} (${mNum}월 누적 ${mStats.attended}회 출석${attendanceStreak >= 2 ? ` · ${attendanceStreak}연속` : ""})`,
    `• 단어: ${vocabLine}`,
    `• 이전 수업 과제: ${hwLabel} / 클리닉: ${clinicLabel}`,
    ...omrLines,
    ``,
    `■ 담당 강사 클리닉 피드백`,
    ``,
    `1. 출결 & 학습 태도`,
    attitude,
    ``,
    `2. 단어 · 클리닉 정밀 진단`,
    diagnosis,
    ``,
    `3. 다음 회차 처방 & 가정 협조`,
    prescription,
  ];

  if (reportUrl) {
    lines.push(``, `■ 학부모 모바일 학습 리포트 (로그인 없이 바로 확인)`, `▶ ${reportUrl}`);
  }

  lines.push(``, `입시는이쌤 영어 강사 김웅기 드림`);

  return {
    attitude,
    diagnosis,
    prescription,
    fullKakaoText: lines.join("\n"),
    latest: rec,
    trendTags,
    isCustomEdited,
    stats: {
      attendanceStreak,
      homeworkStreak,
      vocabPassStreak,
      clinicAStreak,
      vocabDelta,
      avgVocab,
      monthlyAttended: mStats.attended,
      monthNum: mNum,
    },
  };
}

interface OnboardingClassTemplate {
  fullLabel: string;
  regularSchedule: string;
  clinicSchedule: string;
  extraClinic: string;
  parentTextbooks: string;
  studentTextbooks: string;
}

const ONBOARDING_TEMPLATES: Record<string, OnboardingClassTemplate> = {
  심학1: {
    fullLabel: "심학고 예비고1",
    regularSchedule: "매주 화 / 목 18:00 ~ 20:00",
    clinicSchedule: "매주 화 / 목 20:00 ~ 22:00 (수업 직후 진행)",
    extraClinic: "매주 금요일 / 토요일 오전 (주중 학습 미흡 학생에 한해 참석)",
    parentTextbooks:
      "시중 교재인 「어법끝 START (쎄듀)」, 「워드마스터 수능 2000 (이투스북)」과 함께 강사 자체 제작 교재(독해·서술형)로 진행합니다.\n자체 제작 교재는 학원에서 준비하여 배부할 예정이므로, 시중 교재 2권은 첫 등원하는 날(또는 구매 가능 시 바로) 개별 구매하여 지참해 주시면 됩니다.",
    studentTextbooks:
      "• 개별 구매: 어법끝 START (쎄듀), 워드마스터 수능 2000 (이투스북)\n• 학원 배부: 자체 제작 독해·서술형 교재 (첫날 학원에서 나눠드립니다)",
  },
  교하1: {
    fullLabel: "교하고 예비고1",
    regularSchedule: "매주 수 20:00 ~ 22:00 / 토 13:00 ~ 15:00",
    clinicSchedule: "매주 수 18:00 ~ 20:00 (수업 전) / 토 15:00 ~ 17:00 (수업 직후)",
    extraClinic: "매주 금요일 / 토요일 오전 (주중 학습 미흡 학생에 한해 참석)",
    parentTextbooks:
      "시중 교재인 「어법끝 START (쎄듀)」, 「워드마스터 수능 2000 (이투스북)」과 함께 강사 자체 제작 교재(독해·서술형)로 진행합니다.\n자체 제작 교재는 학원에서 준비하여 배부할 예정이므로, 시중 교재 2권은 첫 등원하는 날(또는 구매 가능 시 바로) 개별 구매하여 지참해 주시면 됩니다.",
    studentTextbooks:
      "• 개별 구매: 어법끝 START (쎄듀), 워드마스터 수능 2000 (이투스북)\n• 학원 배부: 자체 제작 독해·서술형 교재 (첫날 학원에서 나눠드립니다)",
  },
  심학2: {
    fullLabel: "심학고 예비고2",
    regularSchedule: "매주 월 / 수 18:00 ~ 20:00",
    clinicSchedule: "매주 월 / 수 20:00 ~ 22:00 (수업 후 진행)",
    extraClinic: "매주 금요일 / 토요일 오전 (주중 학습 미흡 학생에 한해 참석)",
    parentTextbooks:
      "시중 교재인 「어법끝 START (쎄듀)」, 「마더텅 고2 영어 미니 모의고사 (12문항)」, 「워드마스터 수능 2000 (이투스북)」 3권으로 진행합니다.\n교재는 모두 개별 구매하여 첫 등원하는 날(또는 구매 가능 시 바로) 지참해 주시면 됩니다.",
    studentTextbooks:
      "• 개별 구매(3권): 어법끝 START (쎄듀), 마더텅 고2 영어 미니 모의고사 (12문항), 워드마스터 수능 2000 (이투스북)",
  },
  심학3: {
    fullLabel: "심학고 예비고3",
    regularSchedule: "매주 화 20:00 ~ 22:00 / 토 15:00 ~ 17:00",
    clinicSchedule: "매주 화 18:00 ~ 20:00 / 토 13:00 ~ 15:00 (수업 전 진행)",
    extraClinic: "매주 금요일 / 토요일 오전 (주중 학습 미흡 학생에 한해 참석)",
    parentTextbooks:
      "시중 교재인 「어법끝 실전 모의고사 (쎄듀)」, 「EBS 수능 기출의 미래 영어독해 (EBS)」, 「워드마스터 수능 2000 (이투스북)」과 함께 강사 자체 제작 듣기 교재로 진행합니다.\n자체 듣기 교재는 학원에서 제본 배부할 예정이므로, 시중 교재 3권은 개별 구매하여 지참해 주시면 됩니다.",
    studentTextbooks:
      "• 개별 구매(3권): 어법끝 실전 모의고사 (쎄듀), EBS 수능 기출의 미래 영어독해, 워드마스터 수능 2000 (이투스북)\n• 학원 배부: 고3 실전 듣기 자체 제본 교재",
  },
};

export function buildNewStudentParentMessage(
  name: string,
  className: string,
  firstDay = ""
): string {
  const cls = getClassDef(className);
  const tpl = ONBOARDING_TEMPLATES[cls.id] || ONBOARDING_TEMPLATES["심학1"];
  const firstDayLine = firstDay.trim() ? `\n• 첫 등원일: ${firstDay.trim()}` : "";

  return `[입시는이쌤 영어 · 김웅기T] ${tpl.fullLabel} 수강 안내

안녕하십니까, ${name} 학생 학부모님.
입시는이쌤 고등부 ${cls.school} 영어를 담당하는 강사 김웅기입니다.
${name} 학생의 등록을 진심으로 환영하며, 수업 시간표·교재 및 첫 수업 안내를 드립니다.

1. 시간표 및 클리닉${firstDayLine}
• 정규 수업: ${tpl.regularSchedule}
• 정규 클리닉: ${tpl.clinicSchedule}
• 추가 의무 클리닉: ${tpl.extraClinic}

추가 의무 클리닉은 전체 학생이 아닌, 주중 단어 시험 미통과·과제 미흡·클리닉 성취도 부족 등 공백이 발생한 해당 학생에 한해 진행하는 보충 시간입니다. 보완 정도에 따라 귀가 시간이 달라질 수 있으며, 매주 수업 종료 후 출결·단어·클리닉 결과와 보완점을 담은 학부모 정밀 리포트를 발송해 드립니다.

2. 교재
${tpl.parentTextbooks}

3. 첫 수업 전 초기 상담(10~15분) 및 후속 안내
첫 수업 전(또는 첫 등원 시) ${name} 학생과 10~15분 정도 1:1 초기 상담을 진행할 예정입니다. 학생의 현재 학습 상황과 강점·약점을 미리 파악하여 앞으로의 수업 및 학습 방향을 잡기 위함이니 부담 갖지 않으셔도 됩니다.
학부모님은 별도로 참석하지 않으셔도 괜찮으며, 곧 전화드려 인사 및 상담 일정을 상의드리겠습니다. (첫 수업 완료 후에는 학생의 수업 태도와 학습 진단을 바탕으로 학부모님과 별도 상담을 진행할 예정입니다.)

4. 강사 OT 영상 안내
자세한 제 소개 및 성과, 수업 내용과 연간 커리큘럼은 아래 OT 영상에서도 확인하실 수 있습니다.
▶ ${cls.otYoutubeUrl}

궁금하신 점 있으시면 언제든 이 번호로 연락 주시기 바랍니다. 학원을 믿고 선택해 주신 만큼 실질적인 결과로 끝까지 책임을 다하겠습니다. 감사합니다.

입시는이쌤 영어 강사 김웅기 드림`;
}

export function buildNewStudentStudentMessage(
  name: string,
  className: string,
  firstDay = ""
): string {
  const cls = getClassDef(className);
  const tpl = ONBOARDING_TEMPLATES[cls.id] || ONBOARDING_TEMPLATES["심학1"];
  const firstDayNote = firstDay.trim() ? ` (${firstDay.trim()} 첫 수업)` : "";

  return `안녕하세요, ${name} 학생! 입시는이쌤 ${tpl.fullLabel} 영어 담당 김웅기 선생님입니다 😊
등록 반갑고, 앞으로 함께 영어 확실하게 잡아봐요!

■ 수업 시간${firstDayNote}
• 정규 수업: ${tpl.regularSchedule}
• 클리닉: ${tpl.clinicSchedule}

■ 준비물 & 교재
• 첫날은 필기구만 챙겨와도 괜찮습니다! (교재는 준비되는 대로 챙겨와 주세요)
${tpl.studentTextbooks}

■ 강사 OT 영상 (수업 전에 짧게 보고 오면 흐름 잡기 좋습니다!)
▶ ${cls.otYoutubeUrl}

첫 등원할 때 10분 정도 가볍게 1:1로 이야기 나누면서 현재 영어 학습 상황 함께 체크할 예정이에요. 부담 갖지 말고 편하게 오세요!
이 번호 '김웅기 영어선생님'으로 저장해 두시고, 궁금한 점이나 지각·결석 이슈가 생기면 언제든 편하게 연락 주세요 🙌`;
}

export type Step4MessageMode = "new" | "new_parent" | "new_student" | "existing";

export function buildStep4Message(
  name: string,
  className: string,
  mode: Step4MessageMode = "new_parent",
  firstDay = ""
): string {
  if (mode === "new" || mode === "new_parent") {
    return buildNewStudentParentMessage(name, className, firstDay);
  }
  if (mode === "new_student") {
    return buildNewStudentStudentMessage(name, className, firstDay);
  }

  const cls = getClassDef(className);
  const ot = cls.otYoutubeUrl;

  // Existing student opening notice
  const firstDayStr =
    cls.id === "심학1" ? "12월 17일(목) 18:00"
    : cls.id === "교하1" ? "12월 16일(수) 20:00"
    : cls.id === "심학2" ? "12월 16일(수) 18:00"
    : "12월 19일(토) 15:00";
  const bookDue =
    cls.id === "심학2" ? "12월 21일(월)"
    : cls.id === "교하1" ? "12월 23일(수)"
    : "12월 22일(화)";

  return `[입시는이쌤 영어 · 김웅기T] ${cls.school} 예비고${cls.grade} 담당 강사 인사 및 개강 안내

안녕하십니까, 학부모님.
12월 16일부터 ${cls.school} 예비고${cls.grade} 영어 수업을 담당하게 된 강사 김웅기입니다.

■ 수업 및 클리닉 시간표
• 정규 수업: ${cls.schedule}
• 정규 클리닉: ${cls.clinic}
• 첫 수업일: ${firstDayStr} (시중 교재는 ${bookDue} 수업 전까지 개별 구매 후 지참)

■ 강사 OT 영상 안내
자세한 제 소개 및 성과, 수업 내용과 연간 커리큘럼은 아래 OT 영상에서 확인하실 수 있습니다.
▶ ${ot}

금일 오후 10시 이후부터 이번 주 중으로 순차적으로 간단한 인사 및 겨울방학 학습 방향 안내차 전화드리겠습니다. 통화가 어려우신 시간대가 있으실 경우 미리 회신해 주시면 맞추어 연락드리겠습니다. 감사합니다.

입시는이쌤 영어 강사 김웅기 드림`;
}

export function buildSmsUrl(phone: string, body: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  const encoded = encodeURIComponent(body);
  const isApple =
    typeof navigator !== "undefined" &&
    /iPad|iPhone|iPod|Macintosh/i.test(navigator.userAgent);
  const sep = isApple ? "&" : "?";
  return `sms:${digits}${sep}body=${encoded}`;
}

export function getSmsByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    bytes += text.charCodeAt(i) > 127 ? 2 : 1;
  }
  return bytes;
}

export { WK_CLASSES };
