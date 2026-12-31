"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  FileText,
  Filter,
  ListChecks,
  MessageSquare,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  getClassesForDate,
  getLocalTodayIso,
  getWeekLabelForDate,
  normalizeClassName,
  WK_CLASSES,
} from "@/lib/classes";
import {
  applyClinicFollowupToMemo,
  ATTENDANCE_META,
  AttendanceStatus,
  buildVocabPrintHref,
  CLINIC_FOLLOWUP_OPTIONS,
  CLINIC_GRADE_META,
  ClinicFollowupPlan,
  ClinicGrade,
  DailyRecord,
  detectClinicFollowup,
  formatKoreanShortDate,
  getRetestStatusMeta,
  getScheduledVocabRange,
  getStudentDateStatus,
  HOMEWORK_META,
  HomeworkStatus,
  isRetestTargetRecord,
  resolveRecordVocabRange,
  WkStudentRow,
} from "@/lib/wk-ops";

interface TaTaskItem {
  id: string;
  task_date: string;
  class_name: string;
  title: string;
  note: string;
  priority: "high" | "normal";
  is_done: boolean;
}

interface TaHandoverItem {
  task_date: string;
  content: string;
  acknowledged_at: string | null;
  acknowledged_by: string;
  updated_at: string;
}

interface QrVocabSub {
  id: string;
  class_name: string;
  student_name: string;
  score: number;
  wrong_count: number;
  total_questions: number;
}

interface MissingHomeworkOmrItem {
  id: string;
  className: string;
  examKey: string;
  examTitle: string;
  bookTitle: string;
  scopeLabel: string;
  dueLabel: string;
  noticeTitle: string;
  totalCount: number;
  submittedCount: number;
  missingCount: number;
  missingStudents: Array<{ id: string; name: string; className: string }>;
  preEnrollmentCount: number;
  adminHref: string;
  studentOmrHref: string;
}

interface MissingVocabQrItem {
  sessionId: string;
  title: string;
  className: string;
  testDate: string;
  isActive: boolean;
  totalQuestions: number;
  passScore: number;
  totalCount: number;
  submittedCount: number;
  missingCount: number;
  missingStudents: Array<{ id: string; name: string; className: string }>;
  preEnrollmentCount: number;
  adminHref: string;
  studentQrHref: string;
}

interface RowDraft {
  attendance: AttendanceStatus | null;
  vocab_score: string; // "" means NOT ENTERED YET
  vocab_range: string;
  homework_status: HomeworkStatus | null;
  clinic_grade: ClinicGrade | null;
  followup_plan: ClinicFollowupPlan;
  retest_date: string;
  makeup_date: string;
  memo: string;
}

type PresetCategory = "homework" | "clinic";

const DEFAULT_HOMEWORK_PRESETS = [
  "전 문항 성실히 풀이 및 오답 근거 정리까지 완벽 수행",
  "지문 구문 표시와 모르는 어휘 정리가 매우 꼼꼼함",
  "일부 문항 미풀이·채점 누락 — 현장에서 즉시 보완 점검 완료",
  "풀이 완료했으나 오답 근거 파악이 약해 재점검 지도",
  "과제 미지참/미완료 — 다음 수업 전까지 마무리 후 점검 예정",
];

const DEFAULT_CLINIC_PRESETS = [
  "핵심 어법(동사·준동사·관계사) 적용 정확도 우수",
  "문장 구조 분석(직독직해) 속도와 정확도가 눈에 띄게 향상됨",
  "주제문·선지 소거 근거 파악이 매우 안정적임",
  "빈칸·순서 등 고난도 유형 근거 찾기 추가 훈련 진행",
  "어법 개념 흔들림 있어 유사 변형 문항 1:1 재점검 완료",
  "수업 집중도와 필기 태도 우수, 질문 참여도 매우 좋음",
  "결석·조퇴분 복습 영상 시청 및 필기 보완 확인 완료",
];

const CUSTOM_PRESETS_STORAGE_KEY = "wk_clinic_custom_presets_v1";

const ATTENDANCE_OPTIONS: AttendanceStatus[] = ["present", "late", "early_leave", "absent"];
const HOMEWORK_OPTIONS: HomeworkStatus[] = ["done", "partial", "missing", "none"];
const CLINIC_OPTIONS: ClinicGrade[] = ["A", "B", "C", "incomplete"];

function stripFollowupTagFromMemo(memo: string): string {
  return applyClinicFollowupToMemo(memo || "", "");
}

type BoardTab = "attendance" | "vocab" | "clinic";

function getVocabValidation(d: RowDraft): {
  missingRequired: string[];
  missingWarnings: string[];
  isComplete: boolean;
} {
  if (d.attendance === "absent") {
    return { missingRequired: [], missingWarnings: [], isComplete: true };
  }
  const missingRequired: string[] = [];
  if (d.vocab_score.trim() === "") missingRequired.push("단어 점수");
  return {
    missingRequired,
    missingWarnings: [],
    isComplete: missingRequired.length === 0,
  };
}

function getClinicValidation(d: RowDraft): {
  missingRequired: string[];
  missingWarnings: string[];
  isComplete: boolean;
} {
  if (d.attendance === "absent") {
    return { missingRequired: [], missingWarnings: [], isComplete: true };
  }
  const missingRequired: string[] = [];
  const missingWarnings: string[] = [];

  if (!d.homework_status) missingRequired.push("이전 과제");
  if (!d.clinic_grade) missingRequired.push("클리닉 등급");

  if (d.clinic_grade === "C" || d.clinic_grade === "incomplete") {
    if (!d.followup_plan) {
      missingWarnings.push("보완 방식");
    } else if (d.followup_plan === "custom_date" && !d.makeup_date) {
      missingWarnings.push("보완 요일(날짜)");
    }
  }

  return {
    missingRequired,
    missingWarnings,
    isComplete: missingRequired.length === 0 && missingWarnings.length === 0,
  };
}

export default function AdminTodayBoardPage() {
  const [recordDate, setRecordDate] = useState(() => getLocalTodayIso());
  const weekLabel = useMemo(() => getWeekLabelForDate(recordDate), [recordDate]);
  const dayInfo = useMemo(() => getClassesForDate(recordDate), [recordDate]);

  const [selectedClass, setSelectedClass] = useState<string>("today");
  const [boardTab, setBoardTab] = useState<BoardTab>("attendance");
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);

  const [students, setStudents] = useState<WkStudentRow[]>([]);
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const [qrSubs, setQrSubs] = useState<QrVocabSub[]>([]);
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [loading, setLoading] = useState(true);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [isAssistant, setIsAssistant] = useState(false);

  // Validation warning banner before bulk save
  const [saveIssues, setSaveIssues] = useState<
    Array<{ studentId: string; name: string; items: string[] }>
  >([]);

  // Collapsible TA Tasks & Freeform Handover strip
  const [tasksOpen, setTasksOpen] = useState(false);
  const [todayTasks, setTodayTasks] = useState<TaTaskItem[]>([]);
  const [todayHandover, setTodayHandover] = useState<TaHandoverItem | null>(null);
  const [handoverDraft, setHandoverDraft] = useState("");
  const [savingHandover, setSavingHandover] = useState(false);
  const [quickTaskText, setQuickTaskText] = useState("");
  const [addingTask, setAddingTask] = useState(false);

  // Collapsible Missing OMR & Vocab QR strip
  const [missingOpen, setMissingOpen] = useState(true);
  const [missingShowAllClasses, setMissingShowAllClasses] = useState(false);
  const [missingHomeworkOmr, setMissingHomeworkOmr] = useState<MissingHomeworkOmrItem[]>([]);
  const [missingVocabQr, setMissingVocabQr] = useState<MissingVocabQrItem[]>([]);
  const [loadingMissing, setLoadingMissing] = useState(false);

  // Collapsible Today's Cross-Class Word Retest strip (반 상관 X)
  const [todayRetestOpen, setTodayRetestOpen] = useState(true);
  const [quickRetestScores, setQuickRetestScores] = useState<Record<string, string>>({});
  const [savingQuickRetestId, setSavingQuickRetestId] = useState<string | null>(null);

  // Quick memo presets
  const [openPreset, setOpenPreset] = useState<{
    studentId: string;
    category: PresetCategory;
  } | null>(null);
  const [customPresets, setCustomPresets] = useState<{ homework: string[]; clinic: string[] }>({
    homework: [],
    clinic: [],
  });
  const [newPresetText, setNewPresetText] = useState("");
  const [savingPreset, setSavingPreset] = useState(false);

  useEffect(() => {
    if (typeof document !== "undefined") {
      setIsAssistant(document.cookie.includes("admin_role_ui=assistant"));
    }
    let localHw: string[] = [];
    let localClinic: string[] = [];
    try {
      const raw = window.localStorage.getItem(CUSTOM_PRESETS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        localHw = Array.isArray(parsed?.homework) ? parsed.homework : [];
        localClinic = Array.isArray(parsed?.clinic) ? parsed.clinic : [];
        setCustomPresets({ homework: localHw, clinic: localClinic });
      }
    } catch {
      // ignore
    }

    fetch("/api/admin/memo-presets", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json?.presets) return;
        const merged = {
          homework: Array.from(new Set([...(json.presets.homework || []), ...localHw])),
          clinic: Array.from(new Set([...(json.presets.clinic || []), ...localClinic])),
        };
        setCustomPresets(merged);
        try {
          window.localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
      })
      .catch(() => {});
  }, []);

  async function handleAddCustomPreset(category: PresetCategory, applyToStudentId?: string) {
    const text = newPresetText.trim();
    if (!text) return;
    const defaults = category === "homework" ? DEFAULT_HOMEWORK_PRESETS : DEFAULT_CLINIC_PRESETS;
    if (defaults.includes(text) || customPresets[category].includes(text)) {
      if (applyToStudentId) toggleMemoPhrase(applyToStudentId, text);
      setNewPresetText("");
      toast("이미 등록된 문구여서 바로 선택했습니다.");
      return;
    }
    setSavingPreset(true);
    try {
      const res = await fetch("/api/admin/memo-presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, text }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        toast.error(j.error || "문구 저장 실패");
        return;
      }
      const next = {
        ...customPresets,
        [category]: [...customPresets[category], text],
      };
      setCustomPresets(next);
      try {
        window.localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      if (applyToStudentId) {
        toggleMemoPhrase(applyToStudentId, text);
      }
      setNewPresetText("");
      toast.success("자주 쓰는 문구에 추가했습니다.");
    } finally {
      setSavingPreset(false);
    }
  }

  async function handleDeleteCustomPreset(category: PresetCategory, phrase: string) {
    const next = {
      ...customPresets,
      [category]: customPresets[category].filter((p) => p !== phrase),
    };
    setCustomPresets(next);
    try {
      window.localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    await fetch(
      `/api/admin/memo-presets?category=${encodeURIComponent(category)}&text=${encodeURIComponent(phrase)}`,
      { method: "DELETE" }
    ).catch(() => {});
    toast.success("커스텀 문구를 삭제했습니다.");
  }

  useEffect(() => {
    let mounted = true;
    async function loadBase() {
      setLoading(true);
      try {
        const supabase = createClient();
        const [{ data: stuData }, recRes] = await Promise.all([
          supabase
            .from("students")
            .select("*")
            .order("class_name", { ascending: true })
            .order("name", { ascending: true }),
          fetch("/api/admin/daily-records", { cache: "no-store" }),
        ]);
        if (!mounted) return;
        setStudents((stuData as WkStudentRow[]) || []);
        if (recRes.ok) {
          const j = await recRes.json();
          setRecords((j.records as DailyRecord[]) || []);
        }
      } catch {
        // ignore
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadBase();
    return () => {
      mounted = false;
    };
  }, []);

  async function refreshMissingSummary(targetDate = recordDate) {
    setLoadingMissing(true);
    try {
      const res = await fetch(`/api/admin/missing-submissions?date=${targetDate}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const mj = await res.json();
        setMissingHomeworkOmr((mj.homeworkOmr as MissingHomeworkOmrItem[]) || []);
        setMissingVocabQr((mj.vocabQr as MissingVocabQrItem[]) || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingMissing(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    async function loadForDate() {
      setLoadingMissing(true);
      try {
        const [taRes, qrRes, missRes] = await Promise.all([
          fetch(`/api/admin/ta-tasks?date=${recordDate}`, { cache: "no-store" }),
          fetch(`/api/admin/vocab-check?date=${recordDate}`, { cache: "no-store" }),
          fetch(`/api/admin/missing-submissions?date=${recordDate}`, { cache: "no-store" }),
        ]);
        if (!mounted) return;
        if (taRes.ok) {
          const j = await taRes.json();
          const list = (j.tasks as TaTaskItem[]) || [];
          const h = (j.handover as TaHandoverItem | null) || null;
          setTodayTasks(list);
          setTodayHandover(h);
          setHandoverDraft(h?.content || "");
          if (list.some((t) => !t.is_done) || Boolean(h?.content?.trim())) {
            setTasksOpen(true);
          }
        }
        if (qrRes.ok) {
          const qj = await qrRes.json();
          setQrSubs((qj.submissions as QrVocabSub[]) || []);
        }
        if (missRes.ok) {
          const mj = await missRes.json();
          setMissingHomeworkOmr((mj.homeworkOmr as MissingHomeworkOmrItem[]) || []);
          setMissingVocabQr((mj.vocabQr as MissingVocabQrItem[]) || []);
        }
      } catch {
        // ignore
      } finally {
        if (mounted) setLoadingMissing(false);
      }
    }
    loadForDate();
    setDrafts({});
    setSaveIssues([]);
    return () => {
      mounted = false;
    };
  }, [recordDate]);

  const recordByStudentId = useMemo(() => {
    const map = new Map<string, DailyRecord>();
    for (const r of records) {
      if (r.record_date === recordDate) {
        map.set(r.student_id, r);
      }
    }
    return map;
  }, [records, recordDate]);

  const { classStudents, preEnrollmentStudents } = useMemo(() => {
    const active: WkStudentRow[] = [];
    const pre: Array<{ student: WkStudentRow; firstDayLabel: string }> = [];
    for (const s of students) {
      const cls = normalizeClassName(s.class_name);
      const matchesClass =
        selectedClass === "today"
          ? dayInfo.classIds.length === 0
            ? true
            : dayInfo.classIds.includes(cls)
          : selectedClass === "all"
            ? true
            : cls === selectedClass;
      if (!matchesClass) continue;

      const dateStatus = getStudentDateStatus(s, recordDate);
      if (dateStatus.status === "before_start" && !recordByStudentId.has(s.id)) {
        pre.push({ student: s, firstDayLabel: dateStatus.firstDayLabel });
      } else {
        active.push(s);
      }
    }
    return { classStudents: active, preEnrollmentStudents: pre };
  }, [students, selectedClass, dayInfo, recordDate, recordByStudentId]);

  // Map today's QR vocab scores by normalized class + name (or name fallback)
  const qrScoreByStudentId = useMemo(() => {
    const map = new Map<string, QrVocabSub>();
    for (const s of students) {
      const sName = s.name.replace(/\s+/g, "");
      const sCls = normalizeClassName(s.class_name);
      const exact = qrSubs.find(
        (q) =>
          q.student_name.replace(/\s+/g, "") === sName &&
          normalizeClassName(q.class_name) === sCls
      );
      const fallback = qrSubs.find((q) => q.student_name.replace(/\s+/g, "") === sName);
      if (exact || fallback) {
        map.set(s.id, (exact || fallback)!);
      }
    }
    return map;
  }, [students, qrSubs]);

  function getRowDraft(studentId: string): RowDraft {
    if (drafts[studentId]) return drafts[studentId];
    const stu = students.find((s) => s.id === studentId);
    const defaultRange = stu
      ? getScheduledVocabRange(normalizeClassName(stu.class_name), recordDate)?.label || ""
      : "";
    const isFirstDay = stu ? getStudentDateStatus(stu, recordDate).status === "first_day" : false;
    const rec = recordByStudentId.get(studentId);
    if (rec) {
      const isAbsentRec = rec.attendance === "absent";
      const vocabBlank = !isAbsentRec && rec.vocab_entered === false;
      const clinicBlank = !isAbsentRec && rec.clinic_entered === false;
      const detectedPlan =
        !clinicBlank && (rec.clinic_grade === "C" || rec.clinic_grade === "incomplete")
          ? detectClinicFollowup(rec.memo, rec.makeup_date)
          : "";
      return {
        attendance: rec.attendance,
        vocab_score: vocabBlank ? "" : String(rec.vocab_score),
        vocab_range: resolveRecordVocabRange(rec) || defaultRange,
        homework_status: clinicBlank ? (isFirstDay ? "none" : null) : rec.homework_status,
        clinic_grade: clinicBlank ? null : rec.clinic_grade,
        followup_plan: detectedPlan,
        retest_date: rec.retest_date || "",
        makeup_date: clinicBlank ? "" : rec.makeup_date || "",
        memo: stripFollowupTagFromMemo(rec.memo || ""),
      };
    }
    // ZERO FAKE DEFAULTS: unentered student starts truly blank
    // Exception: on a student's exact first day, previous homework is naturally "none"
    return {
      attendance: null,
      vocab_score: "",
      vocab_range: defaultRange,
      homework_status: isFirstDay ? "none" : null,
      clinic_grade: null,
      followup_plan: "",
      retest_date: "",
      makeup_date: "",
      memo: "",
    };
  }

  function patchRow(studentId: string, patch: Partial<RowDraft>) {
    const prev = getRowDraft(studentId);
    const next: RowDraft = { ...prev, ...patch };
    // Auto-mark attendance as present if TA starts typing score/hw/clinic first
    if (
      next.attendance === null &&
      patch.attendance === undefined &&
      (patch.vocab_score !== undefined ||
        patch.homework_status !== undefined ||
        patch.clinic_grade !== undefined)
    ) {
      next.attendance = "present";
    }
    // Clear follow-up plan if clinic grade changed to A or B
    if (patch.clinic_grade === "A" || patch.clinic_grade === "B") {
      next.followup_plan = "";
      next.makeup_date = "";
    }
    // Clear makeup_date if follow-up plan switched away from custom_date
    if (patch.followup_plan !== undefined && patch.followup_plan !== "custom_date") {
      next.makeup_date = "";
    }
    setDrafts((d) => ({ ...d, [studentId]: next }));
    setSaveIssues([]);
  }

  function buildAttendanceOnlyPayload(stu: WkStudentRow, d: RowDraft) {
    if (d.attendance === "absent") {
      return buildAbsentPayload(stu, d);
    }
    return {
      student_id: stu.id,
      class_name: normalizeClassName(stu.class_name),
      record_date: recordDate,
      week_label: weekLabel,
      attendance: d.attendance!,
      vocab_entered: false,
      clinic_entered: false,
    };
  }

  function buildAbsentPayload(stu: WkStudentRow, d: RowDraft) {
    const baseMemo = d.memo.trim() || "결석 보충 (복습 영상 + 단어 시험 + 클리닉·주간테스트)";
    const finalMemo = applyClinicFollowupToMemo(baseMemo, d.followup_plan);
    return {
      student_id: stu.id,
      class_name: normalizeClassName(stu.class_name),
      record_date: recordDate,
      week_label: weekLabel,
      attendance: "absent" as AttendanceStatus,
      vocab_entered: true,
      clinic_entered: true,
      vocab_score: 0,
      vocab_range:
        d.vocab_range.trim() ||
        getScheduledVocabRange(normalizeClassName(stu.class_name), recordDate)?.label ||
        null,
      homework_status: "none" as HomeworkStatus,
      clinic_grade: "incomplete" as ClinicGrade,
      retest_required: true,
      retest_date: d.retest_date || null,
      retest_reason: "결석 보충",
      weekend_summon: true,
      makeup_date: d.followup_plan === "custom_date" && d.makeup_date ? d.makeup_date : null,
      memo: finalMemo,
    };
  }

  function buildVocabOnlyPayload(stu: WkStudentRow, d: RowDraft) {
    if (d.attendance === "absent") {
      return buildAbsentPayload(stu, d);
    }
    const score =
      d.vocab_score.trim() === "" ? 0 : Math.max(0, Math.min(100, Number(d.vocab_score) || 0));
    const isVocabSkipped = score === 0 && /미구매|미응시/.test(d.memo);
    const existing = recordByStudentId.get(stu.id);
    // Preserve existing clinic memo while syncing the "단어 미응시" tag if toggled in vocab tab
    const existingParts = (existing?.memo || "")
      .split(/\s+\/\s+/)
      .map((s) => s.trim())
      .filter((s) => s && s !== "단어 미응시");
    const nextMemo = isVocabSkipped
      ? Array.from(new Set([...existingParts, "단어 미응시"])).join(" / ")
      : existingParts.join(" / ");

    return {
      student_id: stu.id,
      class_name: normalizeClassName(stu.class_name),
      record_date: recordDate,
      week_label: weekLabel,
      attendance: d.attendance || "present",
      vocab_entered: true,
      clinic_entered: false, // API preserves true if clinic was already saved
      vocab_score: score,
      vocab_range:
        d.vocab_range.trim() ||
        getScheduledVocabRange(normalizeClassName(stu.class_name), recordDate)?.label ||
        null,
      retest_required: !isVocabSkipped && score < 90,
      retest_date: score < 90 && !isVocabSkipped && d.retest_date ? d.retest_date : null,
      ...(isVocabSkipped || (existing?.memo || "").includes("단어 미응시") ? { memo: nextMemo } : {}),
    };
  }

  function buildClinicOnlyPayload(stu: WkStudentRow, d: RowDraft) {
    if (d.attendance === "absent") {
      return buildAbsentPayload(stu, d);
    }
    const hw: HomeworkStatus = d.homework_status || "done";
    const grade: ClinicGrade = d.clinic_grade || "A";
    const finalMemo =
      grade === "C" || grade === "incomplete"
        ? applyClinicFollowupToMemo(d.memo, d.followup_plan)
        : stripFollowupTagFromMemo(d.memo);

    return {
      student_id: stu.id,
      class_name: normalizeClassName(stu.class_name),
      record_date: recordDate,
      week_label: weekLabel,
      attendance: d.attendance || "present",
      vocab_entered: false, // API preserves true if vocab was already saved
      clinic_entered: true,
      homework_status: hw,
      clinic_grade: grade,
      weekend_summon: false,
      makeup_date:
        (grade === "C" || grade === "incomplete") &&
        d.followup_plan === "custom_date" &&
        d.makeup_date
          ? d.makeup_date
          : null,
      memo: finalMemo,
    };
  }

  function buildPayloadForTab(tab: BoardTab, stu: WkStudentRow, d: RowDraft) {
    if (tab === "attendance") return buildAttendanceOnlyPayload(stu, d);
    if (tab === "vocab") return buildVocabOnlyPayload(stu, d);
    return buildClinicOnlyPayload(stu, d);
  }

  async function handleAttendanceClick(stu: WkStudentRow, status: AttendanceStatus) {
    const current = getRowDraft(stu.id);
    const saved = recordByStudentId.get(stu.id);

    if (current.attendance === status) {
      if (saved && !drafts[stu.id]) {
        setSavingId(stu.id);
        try {
          const res = await fetch(
            `/api/admin/daily-records?student_id=${encodeURIComponent(stu.id)}&record_date=${encodeURIComponent(recordDate)}`,
            { method: "DELETE" }
          );
          if (!res.ok) {
            toast.error("출결 해제 실패");
            return;
          }
          setRecords((prev) =>
            prev.filter((r) => !(r.student_id === stu.id && r.record_date === recordDate))
          );
          toast(`${stu.name} 기록이 초기화(미체크)되었습니다.`);
        } finally {
          setSavingId(null);
        }
        return;
      }
      setDrafts((prev) => {
        const next = { ...prev };
        if (!saved) {
          delete next[stu.id];
        } else {
          next[stu.id] = { ...current, attendance: null };
        }
        return next;
      });
      return;
    }

    patchRow(stu.id, { attendance: status });
  }

  async function handleSaveSingle(
    stu: WkStudentRow,
    forcePartial = false,
    targetTab: BoardTab = boardTab
  ) {
    const d = getRowDraft(stu.id);
    if (targetTab === "attendance" && !d.attendance) {
      toast.error("먼저 출결 상태를 선택해 주세요.");
      return;
    }
    if (!forcePartial && targetTab === "vocab") {
      const v = getVocabValidation(d);
      if (!v.isComplete) {
        toast.error(`${stu.name}: [${v.missingRequired.join(", ")}] 항목을 입력해 주세요.`);
        return;
      }
    }
    if (!forcePartial && targetTab === "clinic") {
      const v = getClinicValidation(d);
      if (!v.isComplete) {
        const list = [...v.missingRequired, ...v.missingWarnings].join(", ");
        toast.error(`${stu.name}: [${list}] 항목을 먼저 확인해 주세요!`);
        return;
      }
    }

    setSavingId(stu.id);
    try {
      const payload = buildPayloadForTab(targetTab, stu, d);
      const res = await fetch("/api/admin/daily-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "저장 실패");
        return;
      }
      setRecords((prev) => {
        const idx = prev.findIndex(
          (r) => r.student_id === stu.id && r.record_date === recordDate
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = json.record;
          return next;
        }
        return [json.record, ...prev];
      });
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[stu.id];
        return copy;
      });
      const label =
        targetTab === "attendance"
          ? "출결"
          : targetTab === "vocab"
            ? "단어 점수"
            : "과제·클리닉";
      toast.success(`${stu.name} ${label} 저장 완료`);
    } finally {
      setSavingId(null);
    }
  }

  async function handleBulkSave(forcePartial = false, targetTab: BoardTab = boardTab) {
    const targets = classStudents.filter((s) => drafts[s.id]);
    if (targets.length === 0) return;

    const toDelete =
      targetTab === "attendance"
        ? targets.filter((s) => drafts[s.id].attendance === null)
        : [];
    const toUpsert =
      targetTab === "attendance"
        ? targets.filter((s) => drafts[s.id].attendance !== null)
        : targets;

    if (!forcePartial && targetTab !== "attendance") {
      const issues: Array<{ studentId: string; name: string; items: string[] }> = [];
      for (const stu of toUpsert) {
        const v =
          targetTab === "vocab"
            ? getVocabValidation(drafts[stu.id])
            : getClinicValidation(drafts[stu.id]);
        const allMissing = [...v.missingRequired, ...v.missingWarnings];
        if (allMissing.length > 0) {
          issues.push({ studentId: stu.id, name: stu.name, items: allMissing });
        }
      }
      if (issues.length > 0) {
        setSaveIssues(issues);
        toast.error(`빠진 항목이 있는 학생 ${issues.length}명을 상단에서 확인해 주세요.`);
        if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    setBulkSaving(true);
    try {
      if (toUpsert.length > 0) {
        const items = toUpsert.map((stu) =>
          buildPayloadForTab(targetTab, stu, drafts[stu.id])
        );
        const res = await fetch("/api/admin/daily-records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
        });
        const json = await res.json();
        if (!res.ok) {
          toast.error(json.error || "일괄 저장 실패");
          return;
        }
        const savedRows = (json.records as DailyRecord[]) || [];
        setRecords((prev) => {
          const map = new Map<string, DailyRecord>();
          for (const r of prev) map.set(`${r.student_id}::${r.record_date}`, r);
          for (const r of savedRows) map.set(`${r.student_id}::${r.record_date}`, r);
          return Array.from(map.values());
        });
      }

      if (toDelete.length > 0) {
        await Promise.all(
          toDelete.map((stu) =>
            fetch(
              `/api/admin/daily-records?student_id=${encodeURIComponent(stu.id)}&record_date=${encodeURIComponent(recordDate)}`,
              { method: "DELETE" }
            )
          )
        );
        const delIds = new Set(toDelete.map((s) => s.id));
        setRecords((prev) =>
          prev.filter((r) => !(delIds.has(r.student_id) && r.record_date === recordDate))
        );
      }

      setDrafts((prev) => {
        const copy = { ...prev };
        for (const s of targets) delete copy[s.id];
        return copy;
      });
      setSaveIssues([]);
      toast.success(`${targets.length}명의 기록을 한 번에 저장했습니다.`);
    } finally {
      setBulkSaving(false);
    }
  }

  // Speed bulk helpers (edit drafts cleanly without fake-saving!)
  function handleBulkDraftPresent() {
    let count = 0;
    const nextDrafts = { ...drafts };
    for (const stu of classStudents) {
      const cur = getRowDraft(stu.id);
      if (!cur.attendance) {
        nextDrafts[stu.id] = { ...cur, attendance: "present" };
        count += 1;
      }
    }
    if (count === 0) {
      toast("이미 모든 학생의 출결이 체크되어 있습니다.");
      return;
    }
    setDrafts(nextDrafts);
    toast.success(`미체크 ${count}명을 '출석'으로 표시했습니다. (단어·과제·클리닉 입력 후 저장하세요)`);
  }

  function handleBulkDraftHomework(status: HomeworkStatus) {
    let count = 0;
    const nextDrafts = { ...drafts };
    for (const stu of classStudents) {
      const cur = getRowDraft(stu.id);
      if (cur.attendance === "absent") continue;
      if (!cur.homework_status) {
        nextDrafts[stu.id] = {
          ...cur,
          attendance: cur.attendance || "present",
          homework_status: status,
        };
        count += 1;
      }
    }
    if (count === 0) {
      toast("미선택된 과제 항목이 없습니다.");
      return;
    }
    setDrafts(nextDrafts);
    toast.success(`미선택 ${count}명의 이전 과제를 '${HOMEWORK_META[status].label}'로 일괄 선택했습니다.`);
  }

  function handleApplyAllQrScores() {
    let count = 0;
    const nextDrafts = { ...drafts };
    for (const stu of classStudents) {
      const qr = qrScoreByStudentId.get(stu.id);
      if (!qr) continue;
      const cur = getRowDraft(stu.id);
      if (cur.attendance === "absent") continue;
      if (cur.vocab_score !== String(qr.score)) {
        nextDrafts[stu.id] = {
          ...cur,
          attendance: cur.attendance || "present",
          vocab_score: String(qr.score),
        };
        count += 1;
      }
    }
    if (count === 0) {
      toast("새로 불러올 QR 단어 점수가 없습니다.");
      return;
    }
    setDrafts(nextDrafts);
    toast.success(`오늘 단어 QR 점수 ${count}명을 자동으로 채웠습니다!`);
  }

  function toggleMemoPhrase(studentId: string, phrase: string) {
    const prev = getRowDraft(studentId).memo.trim();
    const parts = prev
      ? prev
          .split(" / ")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const exists = parts.includes(phrase);
    const nextParts = exists ? parts.filter((p) => p !== phrase) : [...parts, phrase];
    patchRow(studentId, { memo: nextParts.join(" / ") });
  }

  async function toggleTaTask(task: TaTaskItem) {
    const nextDone = !task.is_done;
    setTodayTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, is_done: nextDone } : t))
    );
    const res = await fetch("/api/admin/ta-tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, is_done: nextDone }),
    });
    if (!res.ok) {
      setTodayTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, is_done: !nextDone } : t))
      );
      toast.error("업무 상태 변경 실패");
    }
  }

  async function handleSaveInlineHandover() {
    setSavingHandover(true);
    try {
      const res = await fetch("/api/admin/ta-tasks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_date: recordDate,
          content: handoverDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "전달사항 저장 실패");
        return;
      }
      const saved = json.handover as TaHandoverItem;
      setTodayHandover(saved);
      setHandoverDraft(saved?.content || "");
      toast.success(
        saved?.content?.trim()
          ? `${formatKoreanShortDate(recordDate)} 조교 전달사항을 저장했습니다.`
          : "전달사항을 비웠습니다."
      );
    } finally {
      setSavingHandover(false);
    }
  }

  async function handleAckInlineHandover() {
    if (!todayHandover?.content?.trim()) return;
    const nextAck = !todayHandover.acknowledged_at;
    setSavingHandover(true);
    try {
      const res = await fetch("/api/admin/ta-tasks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_date: recordDate,
          action: "acknowledge",
          acknowledged: nextAck,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "확인 상태 변경 실패");
        return;
      }
      setTodayHandover(json.handover as TaHandoverItem);
      toast.success(nextAck ? "전달사항을 확인 완료 처리했습니다." : "확인 표시를 해제했습니다.");
    } finally {
      setSavingHandover(false);
    }
  }

  async function handleCopyInlineHandover() {
    const text = handoverDraft.trim() || todayHandover?.content?.trim() || "";
    if (!text) return;
    await navigator.clipboard.writeText(
      `[${formatKoreanShortDate(recordDate) || recordDate} 조교 전달사항]\n${text}`
    );
    toast.success("조교 전달사항을 복사했습니다.");
  }

  async function handleQuickAddTask(e: React.FormEvent) {
    e.preventDefault();
    const title = quickTaskText.trim();
    if (!title) return;
    setAddingTask(true);
    try {
      const res = await fetch("/api/admin/ta-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_date: recordDate,
          class_name:
            selectedClass === "today" || selectedClass === "all"
              ? "전체"
              : selectedClass,
          title,
          priority: "normal",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "등록 실패");
        return;
      }
      setTodayTasks((prev) => [...prev, json.task]);
      setQuickTaskText("");
      toast.success("조교 업무를 추가했습니다.");
    } finally {
      setAddingTask(false);
    }
  }

  // Progress & completion stats across current classStudents
  const progressStats = useMemo(() => {
    let attendanceSaved = 0;
    let vocabSaved = 0;
    let clinicSaved = 0;
    let presentCount = 0;
    let lateCount = 0;
    let earlyCount = 0;
    let absentCount = 0;
    let retestCount = 0;
    let feedbackSent = 0;
    let qrAvailableCount = 0;

    for (const s of classStudents) {
      const rec = recordByStudentId.get(s.id);
      const d = getRowDraft(s.id);
      const isDirty = Boolean(drafts[s.id]);

      if (rec && !isDirty) {
        attendanceSaved += 1;
      }
      if (d.attendance === "present") presentCount += 1;
      else if (d.attendance === "late") lateCount += 1;
      else if (d.attendance === "early_leave") earlyCount += 1;
      else if (d.attendance === "absent") absentCount += 1;

      const isVocabComplete =
        rec &&
        !isDirty &&
        (rec.attendance === "absent" ||
          (rec.vocab_entered !== false && getVocabValidation(d).isComplete));
      if (isVocabComplete) vocabSaved += 1;

      const isClinicComplete =
        rec &&
        !isDirty &&
        (rec.attendance === "absent" ||
          (rec.clinic_entered !== false && getClinicValidation(d).isComplete));
      if (isClinicComplete) clinicSaved += 1;

      if (rec?.retest_required && !rec.retest_completed) retestCount += 1;
      if (rec?.feedback_sent) feedbackSent += 1;
      if (qrScoreByStudentId.has(s.id)) qrAvailableCount += 1;
    }

    const total = classStudents.length;
    const attendancePct = total > 0 ? Math.round((attendanceSaved / total) * 100) : 0;
    const vocabPct = total > 0 ? Math.round((vocabSaved / total) * 100) : 0;
    const clinicPct = total > 0 ? Math.round((clinicSaved / total) * 100) : 0;
    return {
      total,
      attendanceSaved,
      attendancePct,
      vocabSaved,
      vocabPct,
      clinicSaved,
      clinicPct,
      presentCount,
      lateCount,
      earlyCount,
      absentCount,
      retestCount,
      feedbackSent,
      qrAvailableCount,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classStudents, recordByStudentId, drafts, qrScoreByStudentId]);

  const dirtyStudentIds = useMemo(
    () => Object.keys(drafts).filter((id) => classStudents.some((s) => s.id === id)),
    [drafts, classStudents]
  );

  const visibleStudents = useMemo(() => {
    if (!onlyIncomplete) return classStudents;
    return classStudents.filter((s) => {
      const rec = recordByStudentId.get(s.id);
      const d = getRowDraft(s.id);
      if (boardTab === "attendance") {
        return !rec || Boolean(drafts[s.id]) || !d.attendance;
      }
      if (boardTab === "vocab") {
        return (
          !rec ||
          Boolean(drafts[s.id]) ||
          (rec.attendance !== "absent" && rec.vocab_entered === false) ||
          !getVocabValidation(d).isComplete
        );
      }
      return (
        !rec ||
        Boolean(drafts[s.id]) ||
        (rec.attendance !== "absent" && rec.clinic_entered === false) ||
        !getClinicValidation(d).isComplete
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classStudents, onlyIncomplete, recordByStudentId, drafts, boardTab]);

  const doneTaskCount = todayTasks.filter((t) => t.is_done).length;

  const visibleMissingOmr = useMemo(() => {
    if (missingShowAllClasses || selectedClass === "all") return missingHomeworkOmr;
    if (selectedClass === "today") {
      if (dayInfo.classIds.length === 0) return missingHomeworkOmr;
      const filtered = missingHomeworkOmr.filter((item) =>
        dayInfo.classIds.includes(item.className as (typeof dayInfo.classIds)[number])
      );
      return filtered.length > 0 ? filtered : missingHomeworkOmr;
    }
    return missingHomeworkOmr.filter((item) => item.className === selectedClass);
  }, [missingHomeworkOmr, missingShowAllClasses, selectedClass, dayInfo.classIds]);

  const visibleMissingVocab = useMemo(() => {
    if (missingShowAllClasses || selectedClass === "all") return missingVocabQr;
    if (selectedClass === "today") {
      if (dayInfo.classIds.length === 0) return missingVocabQr;
      return missingVocabQr.filter(
        (item) =>
          item.className === "전체" ||
          dayInfo.classIds.includes(item.className as (typeof dayInfo.classIds)[number])
      );
    }
    return missingVocabQr.filter(
      (item) => item.className === "전체" || item.className === selectedClass
    );
  }, [missingVocabQr, missingShowAllClasses, selectedClass, dayInfo.classIds]);

  const totalMissingOmrCount = useMemo(
    () => visibleMissingOmr.reduce((acc, item) => acc + item.missingCount, 0),
    [visibleMissingOmr]
  );
  const totalMissingVocabCount = useMemo(
    () => visibleMissingVocab.reduce((acc, item) => acc + item.missingCount, 0),
    [visibleMissingVocab]
  );

  async function handleCopyMissingHomework(item: MissingHomeworkOmrItem) {
    if (item.missingStudents.length === 0) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://woongki-ipsi.vercel.app";
    const scopePart = item.scopeLabel && item.scopeLabel !== "전체" ? ` (${item.scopeLabel})` : "";
    const msg = [
      `[${item.className}] ${item.examTitle}${scopePart} 과제 OMR 미제출자 (${item.missingCount}명)`,
      `미제출: ${item.missingStudents.map((s) => s.name).join(", ")}`,
      ``,
      `수업 전까지 아래 링크로 OMR 답안을 제출해 주세요!`,
      `▶ ${origin}${item.studentOmrHref}`,
    ].join("\n");
    await navigator.clipboard.writeText(msg);
    toast.success(`[${item.className}] 과제 OMR 미제출 안내를 복사했습니다.`);
  }

  async function handleCopyMissingVocab(item: MissingVocabQrItem) {
    if (item.missingStudents.length === 0) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://woongki-ipsi.vercel.app";
    const msg = [
      `[${item.className}] ${item.title} 단어 오답 QR 미제출자 (${item.missingCount}명)`,
      `미제출: ${item.missingStudents.map((s) => (item.className === "전체" ? `${s.name}(${s.className})` : s.name)).join(", ")}`,
      ``,
      `채점 후 틀린 번호를 아래 링크에 입력해 주세요!`,
      `▶ ${origin}${item.studentQrHref}`,
    ].join("\n");
    await navigator.clipboard.writeText(msg);
    toast.success(`단어 QR 미제출 안내를 복사했습니다.`);
  }

  // Cross-class (반 상관 X) today's scheduled retests + global needs-schedule count
  const { todayCrossClassRetests, needsScheduleTotalCount } = useMemo(() => {
    const stuMap = new Map<string, WkStudentRow>();
    for (const s of students) stuMap.set(s.id, s);

    const todayList: Array<{
      rec: DailyRecord;
      stu: WkStudentRow;
      meta: ReturnType<typeof getRetestStatusMeta>;
    }> = [];
    let needsSched = 0;

    for (const rec of records) {
      if (!isRetestTargetRecord(rec)) continue;
      const stu = stuMap.get(rec.student_id);
      if (!stu) continue;
      const meta = getRetestStatusMeta(rec, recordDate);
      if (meta.bucket === "needs_schedule") needsSched += 1;
      if (meta.isScheduledOnDate) {
        todayList.push({ rec, stu, meta });
      }
    }

    todayList.sort(
      (a, b) =>
        Number(a.rec.retest_completed) - Number(b.rec.retest_completed) ||
        normalizeClassName(a.rec.class_name).localeCompare(normalizeClassName(b.rec.class_name)) ||
        a.stu.name.localeCompare(b.stu.name, "ko") ||
        b.rec.record_date.localeCompare(a.rec.record_date)
    );

    return { todayCrossClassRetests: todayList, needsScheduleTotalCount: needsSched };
  }, [students, records, recordDate]);

  const todayCrossClassPendingCount = useMemo(
    () => todayCrossClassRetests.filter((e) => !e.rec.retest_completed).length,
    [todayCrossClassRetests]
  );

  async function handleCopyTodayCrossClassRetests() {
    if (todayCrossClassRetests.length === 0) return;
    const dateLabel = formatKoreanShortDate(recordDate) || recordDate;
    const pendingList = todayCrossClassRetests.filter((e) => !e.rec.retest_completed);
    const doneList = todayCrossClassRetests.filter((e) => e.rec.retest_completed);
    const lines = [
      `[${dateLabel} 당일 단어 재시험 대상자 · 전체 반 (${todayCrossClassRetests.length}명)]`,
      ...pendingList.map((e) => {
        const cls = normalizeClassName(e.rec.class_name);
        const range = resolveRecordVocabRange(e.rec);
        const rangePart = range ? ` · ${range}` : "";
        const tag = e.meta.isSecondAttempt
          ? "재재시"
          : e.rec.attendance === "absent"
            ? "결석 보충"
            : `${formatKoreanShortDate(e.rec.record_date)} 1차 ${e.rec.vocab_score}점`;
        return `• [${cls}] ${e.stu.name}${rangePart} (${tag})`;
      }),
    ];
    if (doneList.length > 0) {
      lines.push(
        `— 완료 (${doneList.length}명): ${doneList
          .map((e) => `[${normalizeClassName(e.rec.class_name)}] ${e.stu.name}`)
          .join(", ")}`
      );
    }
    await navigator.clipboard.writeText(lines.join("\n"));
    toast.success(`${dateLabel} 당일 단어 재시험 명단을 복사했습니다.`);
  }

  async function handleQuickSaveRetestScore(
    rec: DailyRecord,
    stu: WkStudentRow,
    isSecondAttempt: boolean
  ) {
    const raw = (quickRetestScores[rec.id] ?? "").trim();
    if (raw === "") {
      toast.error("재시험 점수를 먼저 입력해 주세요.");
      return;
    }
    const score = Math.max(0, Math.min(100, Number(raw)));
    if (Number.isNaN(score)) {
      toast.error("올바른 숫자를 입력해 주세요.");
      return;
    }
    const passed = score >= 90;
    setSavingQuickRetestId(rec.id);
    try {
      const payload = isSecondAttempt
        ? {
            student_id: rec.student_id,
            class_name: rec.class_name,
            record_date: rec.record_date,
            week_label: rec.week_label,
            retest_required: true,
            retest2_date: rec.retest2_date || recordDate,
            retest2_score: score,
            retest_completed: passed,
          }
        : {
            student_id: rec.student_id,
            class_name: rec.class_name,
            record_date: rec.record_date,
            week_label: rec.week_label,
            retest_required: true,
            retest_date: rec.retest_date || recordDate,
            retest_score: score,
            retest_completed: passed,
          };

      const res = await fetch("/api/admin/daily-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "저장 실패");
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === json.record.id ? json.record : r)));
      setQuickRetestScores((prev) => {
        const next = { ...prev };
        delete next[rec.id];
        return next;
      });
      toast.success(
        passed
          ? `${stu.name} ${score}점 통과 · 재시험 완료 처리됨`
          : `${stu.name} ${score}점 저장됨 (90점 미만 · 재시험 관리에서 재재시 일정 설정 가능)`
      );
    } finally {
      setSavingQuickRetestId(null);
    }
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* ── Top Date / Class Selector & Progress Header ── */}
      <section className="bg-white border border-[#E4E4E7] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[19px] sm:text-[21px] font-black text-[#111113] tracking-tight">
                {formatKoreanShortDate(recordDate)} 오늘의 수업 입력 보드
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#111113] text-white text-[11px] font-bold">
                {dayInfo.classIds.length > 0
                  ? `${dayInfo.dayLabel}요일 수업: ${dayInfo.classIds.join(" · ")}`
                  : `${dayInfo.dayLabel}요일 정규 수업 없음`}
              </span>
            </div>
            <p className="text-[12.5px] text-[#71717A] mt-1">
              <strong>① 출결</strong> → <strong>② 단어시험</strong> → <strong>③ 과제 · 클리닉</strong>을 각각 따로 빠르게 저장하세요.
            </p>
            {(() => {
              const targetClasses =
                selectedClass === "today"
                  ? dayInfo.classIds.length > 0
                    ? dayInfo.classIds
                    : WK_CLASSES.map((c) => c.id)
                  : selectedClass === "all"
                    ? WK_CLASSES.map((c) => c.id)
                    : [selectedClass];
              const rangeChips = targetClasses
                .map((cid) => ({
                  cid,
                  sched: getScheduledVocabRange(cid, recordDate),
                }))
                .filter((x): x is { cid: string; sched: NonNullable<typeof x.sched> } => Boolean(x.sched));
              if (rangeChips.length === 0) return null;
              return (
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="inline-flex items-center gap-1 text-[11.5px] font-black text-indigo-900">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                    {formatKoreanShortDate(recordDate)} 단어시험 범위:
                  </span>
                  {rangeChips.map(({ cid, sched }) => (
                    <Link
                      key={cid}
                      href={buildVocabPrintHref({
                        className: cid,
                        rangeLabel: sched.label,
                        tier: "main",
                      })}
                      title="클릭해 해당 범위 단어시험지 출력"
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11.5px] font-bold text-indigo-900 transition-colors"
                    >
                      <span className="font-black">{cid}</span>
                      <span>{sched.label}</span>
                      <Printer className="w-3 h-3 text-indigo-600" />
                    </Link>
                  ))}
                </div>
              );
            })()}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FAFAFB] border border-[#E4E4E7] rounded-xl text-[12.5px] font-bold text-[#111113]">
              <Calendar className="w-3.5 h-3.5 text-[#71717A]" />
              <input
                type="date"
                value={recordDate}
                onChange={(e) => setRecordDate(e.target.value)}
                className="bg-transparent outline-none text-[12.5px] font-bold cursor-pointer"
              />
            </label>
            <Link
              href="/admin/vocab-print"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E4E4E7] hover:border-[#111113] bg-white text-[12px] font-bold text-[#111113]"
            >
              <Printer className="w-3.5 h-3.5" />
              단어시험 출력
            </Link>
            <Link
              href="/admin/omr"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E4E4E7] hover:border-[#111113] bg-white text-[12px] font-bold text-[#111113]"
            >
              <FileText className="w-3.5 h-3.5" />
              실시간 OMR
            </Link>
            <Link
              href="/admin/clinic?tab=feedback"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111113] hover:bg-[#27272A] text-white text-[12px] font-bold"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              피드백 · 재시험 ({progressStats.feedbackSent}/{progressStats.total})
            </Link>
          </div>
        </div>

        {/* Class Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#F1F1F4]">
          <button
            type="button"
            onClick={() => setSelectedClass("today")}
            className={`px-3 py-1.5 rounded-xl text-[12px] font-bold transition-colors cursor-pointer ${
              selectedClass === "today"
                ? "bg-[#111113] text-white"
                : "bg-[#F4F4F5] text-[#52525B] hover:text-[#111113]"
            }`}
          >
            오늘 수업 반 ({dayInfo.classIds.length > 0 ? dayInfo.classIds.join("·") : "전체"})
          </button>
          <button
            type="button"
            onClick={() => setSelectedClass("all")}
            className={`px-3 py-1.5 rounded-xl text-[12px] font-bold transition-colors cursor-pointer ${
              selectedClass === "all"
                ? "bg-[#111113] text-white"
                : "bg-[#F4F4F5] text-[#52525B] hover:text-[#111113]"
            }`}
          >
            전체 ({students.length})
          </button>
          {WK_CLASSES.map((c) => {
            const count = students.filter(
              (s) => normalizeClassName(s.class_name) === c.id
            ).length;
            const isTodayClass = dayInfo.classIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedClass(c.id)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-bold transition-colors cursor-pointer ${
                  selectedClass === c.id
                    ? "bg-[#111113] text-white"
                    : "bg-white border border-[#E4E4E7] text-[#3F3F46] hover:border-[#111113]"
                }`}
              >
                {c.id} ({count}){isTodayClass ? " · 오늘" : ""}
              </button>
            );
          })}
        </div>

        {/* Separated 3-Step Workflow Tabs: ① 출결 · ② 단어시험 · ③ 과제 · 클리닉 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          {(
            [
              {
                id: "attendance" as BoardTab,
                title: "① 출결 체크",
                desc: "출석·지각·결석만 빠르게 저장",
                done: progressStats.attendanceSaved,
              },
              {
                id: "vocab" as BoardTab,
                title: "② 단어시험 점수",
                desc: "단어 점수·범위·재시일만 별도 저장",
                done: progressStats.vocabSaved,
              },
              {
                id: "clinic" as BoardTab,
                title: "③ 과제 · 클리닉",
                desc: "이전 과제·클리닉 등급·코멘트 기록",
                done: progressStats.clinicSaved,
              },
            ] as const
          ).map((t) => {
            const active = boardTab === t.id;
            const allDone = t.done === progressStats.total && progressStats.total > 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setBoardTab(t.id);
                  setSaveIssues([]);
                }}
                className={`flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                  active
                    ? "bg-[#111113] text-white border-[#111113] shadow-xs"
                    : "bg-white text-[#3F3F46] border-[#E4E4E7] hover:border-[#111113]"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[13.5px] font-black">{t.title}</p>
                  <p
                    className={`text-[11px] mt-0.5 truncate ${
                      active ? "text-white/75" : "text-[#71717A]"
                    }`}
                  >
                    {t.desc}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums shrink-0 ${
                    active
                      ? "bg-white/15 text-white"
                      : allDone
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-[#F4F4F5] text-[#111113]"
                  }`}
                >
                  {t.done}/{progressStats.total}명
                </span>
              </button>
            );
          })}
        </div>

        {/* Context-Aware Progress Bar + Quick Batch Actions */}
        <div className="bg-[#FAFAFB] border border-[#E4E4E7] rounded-xl p-3.5 space-y-3">
          {boardTab === "attendance" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] font-black text-[#111113]">
                    출결 저장 {progressStats.attendanceSaved} / {progressStats.total}명
                  </span>
                  <span className="text-[11.5px] font-semibold text-[#52525B] tabular-nums">
                    출석 {progressStats.presentCount} · 지각 {progressStats.lateCount} · 조퇴{" "}
                    {progressStats.earlyCount} · 결석 {progressStats.absentCount}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleBulkDraftPresent}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#D4D4D8] hover:border-[#111113] text-[11.5px] font-bold text-[#111113] cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    미체크 전원 출석
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkSave(false, "attendance")}
                    disabled={bulkSaving || dirtyStudentIds.length === 0}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-[11.5px] font-black cursor-pointer ${
                      dirtyStudentIds.length > 0
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-[#E4E4E7] text-[#A1A1AA] cursor-not-allowed"
                    }`}
                  >
                    <Save className="w-3.5 h-3.5" />
                    {bulkSaving
                      ? "저장 중..."
                      : dirtyStudentIds.length > 0
                        ? `출결 ${dirtyStudentIds.length}명 일괄 저장`
                        : "출결 저장됨"}
                  </button>
                </div>
              </div>
              <div className="w-full h-2 bg-[#E4E4E7] rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${progressStats.attendancePct}%` }}
                />
              </div>
            </>
          ) : boardTab === "vocab" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] font-black text-[#111113]">
                    단어시험 저장 {progressStats.vocabSaved} / {progressStats.total}명
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                      progressStats.vocabSaved === progressStats.total && progressStats.total > 0
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {progressStats.vocabSaved === progressStats.total && progressStats.total > 0
                      ? "단어 입력 완료!"
                      : `미입력 ${progressStats.total - progressStats.vocabSaved}명`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOnlyIncomplete((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold border transition-colors cursor-pointer ${
                      onlyIncomplete
                        ? "bg-amber-600 text-white border-amber-600"
                        : "bg-white text-[#3F3F46] border-[#D4D4D8] hover:border-[#111113]"
                    }`}
                  >
                    <Filter className="w-3.5 h-3.5" />
                    {onlyIncomplete ? "미입력만 보는 중" : "미입력만 보기"}
                  </button>
                  {progressStats.qrAvailableCount > 0 && (
                    <button
                      type="button"
                      onClick={handleApplyAllQrScores}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11.5px] font-bold cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      오늘 QR 단어점수 불러오기 ({progressStats.qrAvailableCount}명)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleBulkSave(false, "vocab")}
                    disabled={bulkSaving || dirtyStudentIds.length === 0}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-[11.5px] font-black cursor-pointer ${
                      dirtyStudentIds.length > 0
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-[#E4E4E7] text-[#A1A1AA] cursor-not-allowed"
                    }`}
                  >
                    <Save className="w-3.5 h-3.5" />
                    {bulkSaving
                      ? "저장 중..."
                      : dirtyStudentIds.length > 0
                        ? `단어 점수 ${dirtyStudentIds.length}명 일괄 저장`
                        : "단어 저장됨"}
                  </button>
                </div>
              </div>
              <div className="w-full h-2 bg-[#E4E4E7] rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${progressStats.vocabPct}%` }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] font-black text-[#111113]">
                    과제·클리닉 저장 {progressStats.clinicSaved} / {progressStats.total}명
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                      progressStats.clinicSaved === progressStats.total && progressStats.total > 0
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {progressStats.clinicSaved === progressStats.total && progressStats.total > 0
                      ? "누락 0명 · 완료!"
                      : `미완료 ${progressStats.total - progressStats.clinicSaved}명`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setOnlyIncomplete((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold border transition-colors cursor-pointer ${
                      onlyIncomplete
                        ? "bg-amber-600 text-white border-amber-600"
                        : "bg-white text-[#3F3F46] border-[#D4D4D8] hover:border-[#111113]"
                    }`}
                  >
                    <Filter className="w-3.5 h-3.5" />
                    {onlyIncomplete ? "미입력만 보는 중 (해제)" : "미입력 학생만 보기"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkDraftHomework("done")}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#D4D4D8] hover:border-[#111113] text-[11.5px] font-bold text-[#111113] cursor-pointer"
                  >
                    과제 일괄 완료
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkDraftHomework("none")}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#D4D4D8] hover:border-[#111113] text-[11.5px] font-bold text-[#52525B] cursor-pointer"
                  >
                    과제 일괄 없음
                  </button>
                </div>
              </div>
              <div className="w-full h-2 bg-[#E4E4E7] rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${progressStats.clinicPct}%` }}
                />
              </div>
            </>
          )}
        </div>
      </section>

      {/* ── Pre-Save Validation Warning Banner ── */}
      {saveIssues.length > 0 && (
        <section className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-[14px] font-black text-rose-900">
                  아직 입력되지 않은 항목이 {saveIssues.length}명 있습니다!
                </h2>
                <p className="text-[12px] text-rose-800 mt-0.5">
                  아래 학생들의 빠진 칸을 채워주시면 학부모 피드백 누락을 막을 수 있습니다.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSaveIssues([])}
              className="text-rose-500 hover:text-rose-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {saveIssues.map((iss) => (
              <div
                key={iss.studentId}
                className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-[12px]"
              >
                <span className="font-black text-[#111113]">{iss.name}</span>
                <span className="text-rose-700 font-bold ml-1.5">
                  ({iss.items.join(" · ")} 미입력)
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setOnlyIncomplete(true);
                setSaveIssues([]);
              }}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-black cursor-pointer"
            >
              미입력 학생만 모아보기
            </button>
            <button
              type="button"
              onClick={() => handleBulkSave(true, boardTab)}
              disabled={bulkSaving}
              className="px-3.5 py-2 rounded-xl bg-white border border-rose-300 hover:border-rose-600 text-rose-900 text-[12px] font-bold cursor-pointer"
            >
              그래도 현재 입력분 먼저 저장하기
            </button>
          </div>
        </section>
      )}

      {/* ── Today's Cross-Class Word Retest Roster (반 상관 X) ── */}
      {(todayCrossClassRetests.length > 0 || needsScheduleTotalCount > 0) && (
        <section className="bg-white border-2 border-indigo-200 rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 bg-indigo-50/70 border-b border-indigo-100">
            <button
              type="button"
              onClick={() => setTodayRetestOpen((o) => !o)}
              className="flex items-center gap-2 flex-wrap text-[13px] font-black text-indigo-950 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-indigo-700" />
              <span>{formatKoreanShortDate(recordDate)} 당일 단어 재시험 대상자</span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-700 text-white text-[10.5px] font-black">
                전체 반 · 반 상관 X
              </span>
              {todayCrossClassRetests.length > 0 ? (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-black tabular-nums ${
                    todayCrossClassPendingCount > 0
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {todayCrossClassPendingCount > 0
                    ? `미완료 ${todayCrossClassPendingCount}/${todayCrossClassRetests.length}명`
                    : `전원 완료 (${todayCrossClassRetests.length}명)`}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-800 text-[10.5px] font-bold">
                  당일 예정 0명
                </span>
              )}
              {needsScheduleTotalCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10.5px] font-black tabular-nums">
                  일정 조율 필요 {needsScheduleTotalCount}명
                </span>
              )}
              {todayRetestOpen ? (
                <ChevronUp className="w-4 h-4 text-indigo-600" />
              ) : (
                <ChevronDown className="w-4 h-4 text-indigo-600" />
              )}
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              {todayCrossClassRetests.length > 0 && (
                <button
                  type="button"
                  onClick={handleCopyTodayCrossClassRetests}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-300 hover:border-indigo-600 text-indigo-900 text-[11px] font-bold cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  명단 복사
                </button>
              )}
              <Link
                href="/admin/clinic?tab=retest"
                className="text-[11.5px] font-bold text-indigo-800 hover:text-indigo-950"
              >
                단어 재시험 관리 →
              </Link>
            </div>
          </div>

          {todayRetestOpen && (
            <div className="p-4 sm:px-5">
              {todayCrossClassRetests.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#52525B]">
                  <span>
                    {formatKoreanShortDate(recordDate)}에 예정된 단어 재시험 대상자(전체 반)가 없습니다.
                    {needsScheduleTotalCount > 0 && (
                      <strong className="text-amber-800 ml-1">
                        일정 조율이 필요한 학생이 {needsScheduleTotalCount}명 있습니다.
                      </strong>
                    )}
                  </span>
                  <Link
                    href="/admin/clinic?tab=retest"
                    className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-black hover:bg-amber-200"
                  >
                    일정 조율하러 가기 →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {todayCrossClassRetests.map(({ rec, stu, meta }) => {
                    const cls = normalizeClassName(rec.class_name);
                    const vocabRange = resolveRecordVocabRange(rec);
                    const printHref = buildVocabPrintHref({
                      className: cls,
                      rangeLabel: vocabRange,
                      tier: meta.isSecondAttempt ? "re2" : "re1",
                    });
                    const scoreVal =
                      quickRetestScores[rec.id] ??
                      (meta.isSecondAttempt
                        ? rec.retest2_score !== null && rec.retest2_score !== undefined
                          ? String(rec.retest2_score)
                          : ""
                        : rec.retest_score !== null && rec.retest_score !== undefined
                          ? String(rec.retest_score)
                          : "");
                    return (
                      <div
                        key={rec.id}
                        className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2.5 ${
                          rec.retest_completed
                            ? "bg-emerald-50/40 border-emerald-200"
                            : meta.isSecondAttempt
                              ? "bg-rose-50/50 border-rose-200"
                              : "bg-indigo-50/30 border-indigo-200"
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-[#111113] text-white text-[10.5px] font-black">
                              {cls}
                            </span>
                            <span className="text-[13.5px] font-black text-[#111113]">
                              {stu.name}
                            </span>
                            {vocabRange && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-[10.5px] font-black">
                                <BookOpen className="w-2.5 h-2.5" />
                                {vocabRange}
                              </span>
                            )}
                            {rec.retest_completed ? (
                              <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-black">
                                완료 ✓
                              </span>
                            ) : meta.isSecondAttempt ? (
                              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10.5px] font-black">
                                재재시
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10.5px] font-black">
                                미완료
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#52525B] tabular-nums">
                            {formatKoreanShortDate(rec.record_date)} 수업 ·{" "}
                            {rec.attendance === "absent"
                              ? "결석 단어 보충"
                              : `1차 ${rec.vocab_score}점`}
                            {meta.failedFirstRetest &&
                              rec.retest_score !== null &&
                              ` → 1차 재시 ${rec.retest_score}점`}
                          </p>
                        </div>

                        {!rec.retest_completed ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Link
                              href={printHref}
                              title={`${vocabRange || "단어"} 시험지 출력`}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white border border-[#D4D4D8] hover:border-[#111113] text-[10.5px] font-bold text-[#3F3F46]"
                            >
                              <Printer className="w-3 h-3" />
                              출력
                            </Link>
                            <div className="flex items-center gap-1 bg-white border border-[#D4D4D8] rounded-lg px-2 py-1 text-xs">
                              <span className="text-[10.5px] font-bold text-[#71717A]">
                                {meta.isSecondAttempt ? "재재시" : "재시"}
                              </span>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={scoreVal}
                                onChange={(e) =>
                                  setQuickRetestScores((prev) => ({
                                    ...prev,
                                    [rec.id]: e.target.value,
                                  }))
                                }
                                placeholder="점수"
                                className="w-11 text-center font-black text-[#111113] focus:outline-none tabular-nums"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={savingQuickRetestId === rec.id}
                              onClick={() =>
                                handleQuickSaveRetestScore(rec, stu, meta.isSecondAttempt)
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                            >
                              {savingQuickRetestId === rec.id ? "..." : "저장"}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11.5px] font-black text-emerald-700 tabular-nums">
                            {rec.retest2_score !== null && rec.retest2_score !== undefined
                              ? `재재시 ${rec.retest2_score}점`
                              : rec.retest_score !== null && rec.retest_score !== undefined
                                ? `재시 ${rec.retest_score}점`
                                : "완료됨"}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ── Missing Homework OMR & Vocab QR Overview ── */}
      {(missingHomeworkOmr.length > 0 || missingVocabQr.length > 0) && (
        <section className="bg-white border border-[#E4E4E7] rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFB] border-b border-[#F1F1F4]">
            <button
              type="button"
              onClick={() => setMissingOpen((o) => !o)}
              className="flex items-center gap-2 flex-wrap text-[13px] font-black text-[#111113] cursor-pointer"
            >
              <AlertTriangle
                className={`w-4 h-4 ${
                  totalMissingOmrCount + totalMissingVocabCount > 0
                    ? "text-rose-600"
                    : "text-emerald-600"
                }`}
              />
              <span>과제 OMR · 단어 QR 미제출 현황</span>
              {visibleMissingOmr.length > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-black ${
                    totalMissingOmrCount > 0
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  과제 OMR {totalMissingOmrCount > 0 ? `미제출 ${totalMissingOmrCount}명` : "전원 완료"}
                </span>
              )}
              {visibleMissingVocab.length > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-black ${
                    totalMissingVocabCount > 0
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  단어 QR {totalMissingVocabCount > 0 ? `미제출 ${totalMissingVocabCount}명` : "전원 완료"}
                </span>
              )}
              {missingOpen ? (
                <ChevronUp className="w-4 h-4 text-[#71717A]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#71717A]" />
              )}
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              {selectedClass !== "all" && (
                <button
                  type="button"
                  onClick={() => setMissingShowAllClasses((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    missingShowAllClasses
                      ? "bg-[#111113] text-white border-[#111113]"
                      : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
                  }`}
                >
                  {missingShowAllClasses ? "전체 반 보는 중" : "전체 반 보기"}
                </button>
              )}
              <button
                type="button"
                onClick={() => refreshMissingSummary()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#E4E4E7] hover:border-[#111113] text-[11px] font-bold text-[#52525B] cursor-pointer"
                title="미제출 현황 새로고침"
              >
                <RefreshCw className={`w-3 h-3 ${loadingMissing ? "animate-spin" : ""}`} />
                새로고침
              </button>
              <Link
                href="/admin/omr"
                className="text-[11.5px] font-bold text-[#52525B] hover:text-[#111113]"
              >
                OMR 관리 →
              </Link>
              <Link
                href="/admin/vocab-check"
                className="text-[11.5px] font-bold text-[#52525B] hover:text-[#111113]"
              >
                단어 QR →
              </Link>
            </div>
          </div>

          {missingOpen && (
            <div className="p-4 sm:px-5 space-y-4">
              {/* Homework OMR rows */}
              {visibleMissingOmr.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[11.5px] font-black text-[#52525B]">
                      현재 공지 기준 과제 OMR 제출 현황
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {visibleMissingOmr.map((item) => (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3.5 space-y-2.5 ${
                          item.missingCount > 0
                            ? "bg-rose-50/40 border-rose-200"
                            : "bg-emerald-50/40 border-emerald-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2 py-0.5 rounded-md bg-[#111113] text-white text-[10.5px] font-black">
                                {item.className}
                              </span>
                              <span className="text-[13px] font-black text-[#111113] truncate">
                                {item.examTitle}
                              </span>
                              {item.scopeLabel && item.scopeLabel !== "전체" && (
                                <span className="px-1.5 py-0.5 rounded bg-white border border-[#E4E4E7] text-[10.5px] font-bold text-[#3F3F46]">
                                  {item.scopeLabel}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#71717A] mt-0.5 tabular-nums">
                              제출 <strong className="text-[#111113]">{item.submittedCount}/{item.totalCount}명</strong>
                              {item.missingCount > 0 ? (
                                <span className="text-rose-600 font-black ml-1.5">
                                  · 미제출 {item.missingCount}명
                                </span>
                              ) : (
                                <span className="text-emerald-700 font-black ml-1.5">
                                  · 전원 제출 완료
                                </span>
                              )}
                              {item.preEnrollmentCount > 0 && (
                                <span className="ml-1.5 text-[#A1A1AA]">
                                  (등원 전 {item.preEnrollmentCount}명 제외)
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {item.missingCount > 0 && (
                              <button
                                type="button"
                                onClick={() => handleCopyMissingHomework(item)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-rose-300 hover:border-rose-600 text-rose-800 text-[11px] font-bold cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                복사
                              </button>
                            )}
                            <Link
                              href={item.adminHref}
                              className="px-2 py-1 rounded-lg bg-white border border-[#E4E4E7] hover:border-[#111113] text-[11px] font-bold text-[#111113]"
                            >
                              상세
                            </Link>
                          </div>
                        </div>

                        {item.missingStudents.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {item.missingStudents.map((stu) => (
                              <span
                                key={stu.id}
                                className="px-2 py-0.5 rounded-md bg-white border border-rose-200 text-rose-800 text-[11.5px] font-bold"
                              >
                                {stu.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Vocab QR rows */}
              {visibleMissingVocab.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11.5px] font-black text-[#52525B]">
                    활성 · 오늘 단어 오답 QR 제출 현황
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {visibleMissingVocab.map((item) => (
                      <div
                        key={item.sessionId}
                        className={`rounded-xl border p-3.5 space-y-2.5 ${
                          item.missingCount > 0
                            ? "bg-amber-50/40 border-amber-200"
                            : "bg-emerald-50/40 border-emerald-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2 py-0.5 rounded-md bg-[#111113] text-white text-[10.5px] font-black">
                                {item.className}
                              </span>
                              <span className="text-[13px] font-black text-[#111113] truncate">
                                {item.title}
                              </span>
                              <span className="text-[10.5px] font-bold text-[#71717A] tabular-nums">
                                ({item.testDate})
                              </span>
                            </div>
                            <p className="text-[11px] text-[#71717A] mt-0.5 tabular-nums">
                              제출 <strong className="text-[#111113]">{item.submittedCount}/{item.totalCount}명</strong>
                              {item.missingCount > 0 ? (
                                <span className="text-amber-800 font-black ml-1.5">
                                  · 미제출 {item.missingCount}명
                                </span>
                              ) : (
                                <span className="text-emerald-700 font-black ml-1.5">
                                  · 전원 제출 완료
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {item.missingCount > 0 && (
                              <button
                                type="button"
                                onClick={() => handleCopyMissingVocab(item)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-amber-300 hover:border-amber-600 text-amber-900 text-[11px] font-bold cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                복사
                              </button>
                            )}
                            <Link
                              href={item.adminHref}
                              className="px-2 py-1 rounded-lg bg-white border border-[#E4E4E7] hover:border-[#111113] text-[11px] font-bold text-[#111113]"
                            >
                              상세
                            </Link>
                          </div>
                        </div>

                        {item.missingStudents.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {item.missingStudents.map((stu) => (
                              <span
                                key={stu.id}
                                className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-amber-900 text-[11.5px] font-bold"
                              >
                                {item.className === "전체" ? `${stu.name}(${stu.className})` : stu.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {visibleMissingOmr.length === 0 && visibleMissingVocab.length === 0 && (
                <p className="text-[12px] text-[#71717A]">
                  선택한 반에 현재 집계 중인 과제 OMR 또는 활성 단어 QR이 없습니다.{" "}
                  <button
                    type="button"
                    onClick={() => setMissingShowAllClasses(true)}
                    className="underline font-bold text-[#111113] cursor-pointer"
                  >
                    전체 반 현황 보기
                  </button>
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* ── Collapsible Today TA Handover (Prose) & Tasks Strip ── */}
      <section className="bg-white border border-[#E4E4E7] rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFB] border-b border-[#F1F1F4]">
          <button
            type="button"
            onClick={() => setTasksOpen((o) => !o)}
            className="flex items-center gap-2 flex-wrap text-[13px] font-black text-[#111113] cursor-pointer"
          >
            <ListChecks className="w-4 h-4" />
            <span>오늘의 조교 전달사항 · 업무</span>
            {todayHandover?.content?.trim() && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-black ${
                  todayHandover.acknowledged_at
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-indigo-100 text-indigo-800"
                }`}
              >
                {todayHandover.acknowledged_at ? "전달사항 확인 ✓" : "전달사항 있음"}
              </span>
            )}
            {todayTasks.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#111113] text-white text-[10.5px] font-bold">
                체크 {doneTaskCount}/{todayTasks.length}
              </span>
            )}
            {tasksOpen ? (
              <ChevronUp className="w-4 h-4 text-[#71717A]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#71717A]" />
            )}
          </button>
          <Link
            href="/admin/ta-tasks"
            className="text-[12px] font-bold text-[#52525B] hover:text-[#111113]"
          >
            조교 업무 보드 →
          </Link>
        </div>

        {tasksOpen && (
          <div className="p-4 sm:px-5 space-y-4">
            {/* Freeform Prose Handover Box */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-black text-[#111113] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-indigo-600" />
                  줄글 전달사항
                  {todayHandover?.acknowledged_at && (
                    <span className="text-[11px] font-bold text-emerald-700">
                      ({todayHandover.acknowledged_by || "조교"} 확인 완료 ✓)
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  {(handoverDraft.trim() || todayHandover?.content?.trim()) && (
                    <button
                      type="button"
                      onClick={handleCopyInlineHandover}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#E4E4E7] hover:border-[#111113] text-[11px] font-bold text-[#52525B] cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      카톡 복사
                    </button>
                  )}
                  {isAssistant && todayHandover?.content?.trim() && (
                    <button
                      type="button"
                      disabled={savingHandover}
                      onClick={handleAckInlineHandover}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                        todayHandover.acknowledged_at
                          ? "bg-emerald-600 text-white"
                          : "bg-[#111113] text-white"
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      {todayHandover.acknowledged_at ? "확인 완료 ✓" : "확인 완료"}
                    </button>
                  )}
                </div>
              </div>

              {isAssistant ? (
                todayHandover?.content?.trim() ? (
                  <div className="bg-indigo-50/50 border border-indigo-200 rounded-xl px-3.5 py-3 text-[13px] text-[#111113] leading-relaxed whitespace-pre-wrap">
                    {todayHandover.content}
                  </div>
                ) : (
                  <p className="text-[12px] text-[#71717A]">
                    {formatKoreanShortDate(recordDate)} 줄글 전달사항이 아직 없습니다.
                  </p>
                )
              ) : (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={handoverDraft}
                    onChange={(e) => setHandoverDraft(e.target.value)}
                    placeholder="조교에게 전달할 내용을 카톡 보내듯 편하게 줄글로 작성하세요..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] bg-[#FAFAFB] focus:bg-white focus:border-[#111113] text-[13px] leading-relaxed outline-none resize-y"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#71717A]">
                      저장하면 조교 화면에 바로 표시됩니다.
                    </span>
                    <button
                      type="button"
                      disabled={
                        savingHandover ||
                        handoverDraft.trim() === (todayHandover?.content || "").trim()
                      }
                      onClick={handleSaveInlineHandover}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#111113] hover:bg-[#27272A] disabled:opacity-40 text-white text-[12px] font-black cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingHandover ? "저장 중..." : "전달사항 저장"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Optional Checklist Tasks */}
            {todayTasks.length > 0 && (
              <div className="pt-3 border-t border-[#F1F1F4] space-y-2">
                <span className="text-[11.5px] font-bold text-[#71717A]">체크리스트 업무</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {todayTasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => toggleTaTask(task)}
                      className={`flex items-start gap-2.5 text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                        task.is_done
                          ? "bg-[#FAFAFB] border-[#E4E4E7] text-[#A1A1AA] line-through"
                          : task.priority === "high"
                            ? "bg-amber-50/70 border-amber-200 text-[#111113]"
                            : "bg-white border-[#E4E4E7] text-[#111113] hover:border-[#111113]"
                      }`}
                    >
                      {task.is_done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-[#F4F4F5] text-[#52525B]">
                            {task.class_name}
                          </span>
                          <span className="text-[12.5px] font-bold truncate">{task.title}</span>
                        </div>
                        {task.note && (
                          <p className="text-[11px] text-[#71717A] mt-0.5 truncate">{task.note}</p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isAssistant && (
              <form onSubmit={handleQuickAddTask} className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={quickTaskText}
                  onChange={(e) => setQuickTaskText(e.target.value)}
                  placeholder="체크박스 업무 빠른 추가 (선택)..."
                  className="flex-1 px-3 py-2 rounded-xl border border-[#E4E4E7] text-[12.5px] bg-[#FAFAFB] focus:bg-white focus:border-[#111113] outline-none"
                />
                <button
                  type="submit"
                  disabled={addingTask || !quickTaskText.trim()}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white border border-[#D4D4D8] hover:border-[#111113] text-[#111113] text-[12px] font-bold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  체크 추가
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      {/* ── Step-by-Step Separated Section: ① 출결 / ② 단어시험 / ③ 과제 · 클리닉 ── */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[15px] font-black text-[#111113]">
              {boardTab === "attendance"
                ? `① 출결 체크 명단 (${classStudents.length}명)`
                : boardTab === "vocab"
                  ? `② 단어시험 점수 입력 (${visibleStudents.filter((s) => getRowDraft(s.id).attendance !== "absent").length}명)`
                  : `③ 과제 · 클리닉 입력 (${visibleStudents.filter((s) => getRowDraft(s.id).attendance !== "absent").length}명)`}
            </h2>
            {boardTab === "attendance" && (
              <button
                type="button"
                onClick={() => setBoardTab("vocab")}
                className="text-[11.5px] font-bold text-indigo-700 hover:text-indigo-950 cursor-pointer"
              >
                ② 단어시험 입력으로 이동 →
              </button>
            )}
            {boardTab === "vocab" && (
              <button
                type="button"
                onClick={() => setBoardTab("clinic")}
                className="text-[11.5px] font-bold text-indigo-700 hover:text-indigo-950 cursor-pointer"
              >
                ③ 과제·클리닉 입력으로 이동 →
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => handleBulkSave(false, boardTab)}
            disabled={bulkSaving || dirtyStudentIds.length === 0}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-black transition-all cursor-pointer ${
              dirtyStudentIds.length > 0
                ? "bg-[#111113] hover:bg-[#27272A] text-white shadow-sm"
                : "bg-[#E4E4E7] text-[#A1A1AA] cursor-not-allowed"
            }`}
          >
            <Save className="w-4 h-4" />
            {bulkSaving
              ? "저장 중..."
              : dirtyStudentIds.length > 0
                ? boardTab === "attendance"
                  ? `출결 ${dirtyStudentIds.length}명 일괄 저장`
                  : boardTab === "vocab"
                    ? `단어 점수 ${dirtyStudentIds.length}명 일괄 저장`
                    : `과제·클리닉 ${dirtyStudentIds.length}명 일괄 저장`
                : "모두 저장됨"}
          </button>
        </div>

        {loading ? (
          <div className="bg-white border border-[#E4E4E7] rounded-2xl p-12 text-center text-[13px] text-[#71717A]">
            학생 명단과 오늘 수업 기록을 불러오는 중...
          </div>
        ) : boardTab === "attendance" ? (
          /* ===== TAB 1: FAST ATTENDANCE CHECK ===== */
          classStudents.length === 0 ? (
            <div className="bg-white border border-[#E4E4E7] rounded-2xl p-10 text-center text-[13px] text-[#71717A]">
              선택한 반에 등록된 학생이 없습니다.
            </div>
          ) : (
            <div className="bg-white border border-[#E4E4E7] rounded-2xl divide-y divide-[#F1F1F4] overflow-hidden">
              {classStudents.map((stu) => {
                const cls = normalizeClassName(stu.class_name);
                const saved = recordByStudentId.get(stu.id);
                const d = getRowDraft(stu.id);
                const isDirty = Boolean(drafts[stu.id]);
                const isAbsent = d.attendance === "absent";

                return (
                  <div
                    key={stu.id}
                    className={`px-4 py-3 space-y-2.5 transition-colors ${
                      isDirty
                        ? "bg-amber-50/40"
                        : isAbsent
                          ? "bg-rose-50/30"
                          : "bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded-md bg-[#111113] text-white text-[11px] font-black shrink-0">
                          {cls}
                        </span>
                        <span className="text-[14.5px] font-black text-[#111113]">
                          {stu.name}
                        </span>
                        {getStudentDateStatus(stu, recordDate).status === "first_day" && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10.5px] font-black">
                            오늘 첫 등원
                          </span>
                        )}
                        {saved && !isDirty ? (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-bold">
                            <Check className="w-3 h-3" /> 저장됨
                          </span>
                        ) : isDirty ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10.5px] font-bold">
                            저장 필요
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#A1A1AA]">
                            미체크
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="grid grid-cols-4 gap-1.5 w-[260px] sm:w-[300px]">
                          {ATTENDANCE_OPTIONS.map((st) => {
                            const meta = ATTENDANCE_META[st];
                            const active = d.attendance === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => handleAttendanceClick(stu, st)}
                                title={active ? "다시 누르면 체크 해제" : meta.label}
                                className={`py-1.5 rounded-lg text-[12px] font-black border transition-all cursor-pointer ${
                                  active
                                    ? st === "present"
                                      ? "bg-emerald-600 text-white border-emerald-600"
                                      : st === "late"
                                        ? "bg-amber-500 text-white border-amber-500"
                                        : st === "early_leave"
                                          ? "bg-sky-600 text-white border-sky-600"
                                          : "bg-rose-600 text-white border-rose-600"
                                    : "bg-white text-[#52525B] border-[#D4D4D8] hover:border-[#111113]"
                                }`}
                              >
                                {meta.label}
                              </button>
                            );
                          })}
                        </div>

                        {isDirty && (
                          <button
                            type="button"
                            onClick={() => handleSaveSingle(stu, false, "attendance")}
                            disabled={savingId === stu.id}
                            className="px-2.5 py-1.5 rounded-lg bg-[#111113] hover:bg-[#27272A] text-white text-[11.5px] font-bold cursor-pointer"
                          >
                            {savingId === stu.id ? "..." : "저장"}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Absent quick makeup options right inside Attendance tab */}
                    {isAbsent && (
                      <div className="rounded-xl bg-rose-50/80 border border-rose-200 px-3 py-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11.5px] font-bold text-rose-900">
                            결석 자동 연동: 복습 영상 + 단어 보충(재시험) + 클리닉·주간테스트 보충
                          </span>
                          <input
                            type="text"
                            value={d.memo}
                            onChange={(e) => patchRow(stu.id, { memo: e.target.value })}
                            placeholder="결석 사유·보충 메모 (선택)"
                            className="flex-1 min-w-[180px] max-w-[300px] px-2.5 py-1 rounded-lg border border-rose-200 bg-white text-[11.5px] outline-none"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-rose-200/70">
                          <span className="text-[11px] font-black text-rose-800">보충 방식:</span>
                          {CLINIC_FOLLOWUP_OPTIONS.map((opt) => {
                            const selected = d.followup_plan === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() =>
                                  patchRow(stu.id, {
                                    followup_plan: selected ? "" : opt.key,
                                  })
                                }
                                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                  selected
                                    ? "bg-[#111113] text-white border-[#111113]"
                                    : "bg-white text-rose-900 border-rose-200 hover:border-[#111113]"
                                }`}
                              >
                                {selected ? "✓ " : ""}
                                {opt.label}
                              </button>
                            );
                          })}
                          {d.followup_plan === "custom_date" && (
                            <input
                              type="date"
                              value={d.makeup_date}
                              onChange={(e) => patchRow(stu.id, { makeup_date: e.target.value })}
                              className="px-2 py-0.5 rounded-lg border border-rose-300 bg-white text-[11px] font-bold text-[#111113]"
                            />
                          )}
                          <label className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-900">
                            <span>단어 범위:</span>
                            <input
                              type="text"
                              value={d.vocab_range}
                              onChange={(e) => patchRow(stu.id, { vocab_range: e.target.value })}
                              placeholder="예: 워마 Day 04–06"
                              className="w-28 px-2 py-0.5 rounded-lg border border-rose-200 bg-white text-[11px] font-bold text-[#111113]"
                            />
                          </label>
                          <label className="inline-flex items-center gap-1 ml-auto text-[11px] font-bold text-rose-900">
                            <span>단어 보충일:</span>
                            <input
                              type="date"
                              value={d.retest_date}
                              onChange={(e) => patchRow(stu.id, { retest_date: e.target.value })}
                              className="px-2 py-0.5 rounded-lg border border-rose-200 bg-white text-[11px] font-bold text-[#111113]"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : boardTab === "vocab" ? (
          /* ===== TAB 2: FAST VOCAB SCORE ENTRY ===== */
          visibleStudents.filter((s) => getRowDraft(s.id).attendance !== "absent").length === 0 ? (
            <div className="bg-white border border-[#E4E4E7] rounded-2xl p-10 text-center space-y-2">
              <p className="text-[14px] font-bold text-[#111113]">
                {onlyIncomplete
                  ? "단어 점수 미입력 학생이 0명입니다! 모두 입력 완료되었습니다."
                  : "단어 점수를 입력할 출석 학생이 없습니다."}
              </p>
              {onlyIncomplete && (
                <button
                  type="button"
                  onClick={() => setOnlyIncomplete(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#111113] text-white text-[12px] font-bold cursor-pointer"
                >
                  전체 학생 다시 보기
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-white border border-[#E4E4E7] rounded-2xl divide-y divide-[#F1F1F4] overflow-hidden">
                {visibleStudents
                  .filter((stu) => getRowDraft(stu.id).attendance !== "absent")
                  .map((stu) => {
                    const cls = normalizeClassName(stu.class_name);
                    const saved = recordByStudentId.get(stu.id);
                    const d = getRowDraft(stu.id);
                    const isDirty = Boolean(drafts[stu.id]);
                    const qr = qrScoreByStudentId.get(stu.id);
                    const vocabNum = d.vocab_score.trim() === "" ? null : Number(d.vocab_score);
                    const isVocabSkipped = vocabNum === 0 && /미구매|미응시/.test(d.memo);
                    const needsRetest =
                      vocabNum !== null &&
                      !Number.isNaN(vocabNum) &&
                      vocabNum < 90 &&
                      !isVocabSkipped;
                    const isSavedVocab =
                      Boolean(saved && saved.vocab_entered !== false && !isDirty && d.vocab_score.trim() !== "");

                    return (
                      <div
                        key={stu.id}
                        className={`px-4 py-3 space-y-2 transition-colors ${
                          isDirty
                            ? "bg-amber-50/40"
                            : isSavedVocab
                              ? "bg-emerald-50/20"
                              : "bg-white"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-[#111113] text-white text-[11px] font-black">
                              {cls}
                            </span>
                            <span className="text-[14.5px] font-black text-[#111113]">
                              {stu.name}
                            </span>
                            {d.attendance && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${ATTENDANCE_META[d.attendance].badgeCls}`}
                              >
                                {ATTENDANCE_META[d.attendance].label}
                              </span>
                            )}
                            {isSavedVocab ? (
                              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-bold">
                                <Check className="w-3 h-3" /> 저장됨
                              </span>
                            ) : isDirty ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10.5px] font-bold">
                                저장 필요
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-rose-500">
                                미입력
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <div
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border-2 ${
                                d.vocab_score.trim() === ""
                                  ? "border-dashed border-rose-300 bg-rose-50/40"
                                  : needsRetest
                                    ? "border-amber-400 bg-amber-50"
                                    : "border-[#111113] bg-white"
                              }`}
                            >
                              <input
                                type="number"
                                min={0}
                                max={100}
                                placeholder="점수"
                                value={d.vocab_score}
                                onChange={(e) =>
                                  patchRow(stu.id, { vocab_score: e.target.value })
                                }
                                className="w-14 text-center text-[14.5px] font-black bg-transparent outline-none tabular-nums"
                              />
                              <span className="text-[11.5px] font-bold text-[#71717A]">/ 100</span>
                            </div>

                            <label className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/40 text-[11.5px]">
                              <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                              <input
                                type="text"
                                value={d.vocab_range}
                                onChange={(e) =>
                                  patchRow(stu.id, { vocab_range: e.target.value })
                                }
                                placeholder="워마 Day 07–09"
                                className="w-24 bg-transparent font-bold text-indigo-950 outline-none"
                              />
                            </label>

                            <button
                              type="button"
                              onClick={() => patchRow(stu.id, { vocab_score: "100" })}
                              className="px-2.5 py-1.5 rounded-lg bg-[#F4F4F5] hover:bg-[#111113] hover:text-white text-[11.5px] font-bold text-[#111113] cursor-pointer transition-colors"
                            >
                              100점
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                patchRow(stu.id, {
                                  vocab_score: "0",
                                  memo: d.memo.includes("단어 미응시")
                                    ? d.memo
                                    : d.memo.trim()
                                      ? `${d.memo.trim()} / 단어 미응시`
                                      : "단어 미응시",
                                })
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-bold cursor-pointer transition-colors ${
                                isVocabSkipped
                                  ? "bg-[#52525B] text-white"
                                  : "bg-[#F4F4F5] hover:bg-[#52525B] hover:text-white text-[#52525B]"
                              }`}
                            >
                              미응시
                            </button>

                            {qr && (
                              <button
                                type="button"
                                onClick={() =>
                                  patchRow(stu.id, { vocab_score: String(qr.score) })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-indigo-800 hover:text-white border border-indigo-200 text-[11.5px] font-black cursor-pointer"
                              >
                                <QrCode className="w-3 h-3" />
                                QR {qr.score}
                              </button>
                            )}

                            {isDirty && (
                              <button
                                type="button"
                                onClick={() => handleSaveSingle(stu, false, "vocab")}
                                disabled={savingId === stu.id}
                                className="px-3 py-1.5 rounded-lg bg-[#111113] hover:bg-[#27272A] text-white text-[11.5px] font-black cursor-pointer"
                              >
                                {savingId === stu.id ? "..." : "저장"}
                              </button>
                            )}
                          </div>
                        </div>

                        {needsRetest && (
                          <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[11.5px]">
                            <span className="font-black text-amber-900">
                              ⚠ 90점 미만 → 재시험 자동 등록 · 재시일(선택):
                            </span>
                            <input
                              type="date"
                              value={d.retest_date}
                              onChange={(e) =>
                                patchRow(stu.id, { retest_date: e.target.value })
                              }
                              className="px-2 py-0.5 rounded-lg border border-amber-300 bg-white font-bold text-[#111113] outline-none"
                            />
                            <span className="text-amber-800">
                              {d.retest_date
                                ? `(${formatKoreanShortDate(d.retest_date)})`
                                : "미입력 시 재시험 관리 '일정 조율 필요'에 자동 등록"}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>

              {classStudents.filter((s) => getRowDraft(s.id).attendance === "absent").length > 0 && (
                <div className="bg-rose-50/50 border border-rose-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-rose-900">
                      결석 학생 (
                      {classStudents.filter((s) => getRowDraft(s.id).attendance === "absent").length}
                      명 · 단어 보충 자동 등록됨):
                    </span>
                    {classStudents
                      .filter((s) => getRowDraft(s.id).attendance === "absent")
                      .map((s) => (
                        <span
                          key={s.id}
                          className="px-2 py-0.5 rounded-md bg-white border border-rose-200 font-bold text-rose-800"
                        >
                          {s.name}
                        </span>
                      ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setBoardTab("attendance")}
                    className="font-bold text-rose-700 hover:text-rose-950 underline cursor-pointer"
                  >
                    출결 탭에서 수정
                  </button>
                </div>
              )}
            </div>
          )
        ) : visibleStudents.filter((s) => getRowDraft(s.id).attendance !== "absent").length === 0 ? (
          <div className="bg-white border border-[#E4E4E7] rounded-2xl p-12 text-center space-y-2">
            <p className="text-[14px] font-bold text-[#111113]">
              {onlyIncomplete
                ? "과제·클리닉 미입력 학생이 0명입니다! 모두 깔끔하게 완료되었습니다."
                : "선택한 반에 등록된 출석 학생이 없습니다."}
            </p>
            {onlyIncomplete && (
              <button
                type="button"
                onClick={() => setOnlyIncomplete(false)}
                className="px-3.5 py-1.5 rounded-lg bg-[#111113] text-white text-[12px] font-bold cursor-pointer"
              >
                전체 학생 다시 보기
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {visibleStudents
              .filter((stu) => getRowDraft(stu.id).attendance !== "absent")
              .map((stu) => {
              const cls = normalizeClassName(stu.class_name);
              const saved = recordByStudentId.get(stu.id);
              const d = getRowDraft(stu.id);
              const isDirty = Boolean(drafts[stu.id]);
              const isAbsent = d.attendance === "absent";
              const validation = getClinicValidation(d);
              const allMissing = [...validation.missingRequired, ...validation.missingWarnings];
              const isSavedClinic = Boolean(
                saved && saved.clinic_entered !== false && !isDirty && validation.isComplete
              );
              const hasSavedVocab = Boolean(
                saved && saved.vocab_entered !== false && saved.attendance !== "absent"
              );
              const needsClinicFollowup =
                !isAbsent && (d.clinic_grade === "C" || d.clinic_grade === "incomplete");

              const isPresetOpenHere = openPreset?.studentId === stu.id;
              const hasIssueHighlight = saveIssues.some((i) => i.studentId === stu.id);

              return (
                <article
                  key={stu.id}
                  className={`rounded-2xl border-2 transition-all overflow-hidden ${
                    hasIssueHighlight
                      ? "border-rose-400 bg-rose-50/20"
                      : isDirty
                        ? "border-[#111113] bg-white shadow-sm"
                        : isSavedClinic
                          ? "border-emerald-200 bg-white"
                          : "border-[#E4E4E7] bg-white"
                  }`}
                >
                  {/* Card Header */}
                  <div
                    className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b ${
                      isSavedClinic
                        ? "bg-emerald-50/60 border-emerald-100"
                        : isDirty
                          ? "bg-amber-50/60 border-amber-100"
                          : "bg-[#FAFAFB] border-[#F1F1F4]"
                    }`}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-[#111113] text-white text-[11px] font-black">
                        {cls}
                      </span>
                      <span className="text-[15.5px] font-black text-[#111113]">{stu.name}</span>
                      {d.attendance && (
                        <button
                          type="button"
                          onClick={() => setBoardTab("attendance")}
                          title="출결 탭에서 수정"
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer ${ATTENDANCE_META[d.attendance].badgeCls}`}
                        >
                          {ATTENDANCE_META[d.attendance].label}
                        </button>
                      )}
                      {hasSavedVocab && saved ? (
                        <button
                          type="button"
                          onClick={() => setBoardTab("vocab")}
                          title="단어시험 탭에서 수정"
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer tabular-nums ${
                            saved.vocab_score >= 90
                              ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          단어 {saved.vocab_score}점
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setBoardTab("vocab")}
                          className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[10.5px] font-semibold hover:text-[#111113] cursor-pointer"
                        >
                          단어 미입력
                        </button>
                      )}
                      {getStudentDateStatus(stu, recordDate).status === "first_day" && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-black">
                          오늘 첫 등원
                        </span>
                      )}

                      {isSavedClinic ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                          <Check className="w-3 h-3" /> 입력 완료
                        </span>
                      ) : allMissing.length > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black">
                          미입력: {allMissing.join(" · ")}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[11px] font-black">
                          수정됨 (저장 필요)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {isDirty && (
                        <button
                          type="button"
                          onClick={() => handleSaveSingle(stu, false, "clinic")}
                          disabled={savingId === stu.id}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#111113] hover:bg-[#27272A] text-white text-[12px] font-black cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {savingId === stu.id ? "저장 중..." : "이 학생 저장"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Card Body: Previous Homework + Clinic + Comment Memo ONLY */}
                  <div className="p-4 space-y-3">
                    <>
                        {/* STEP 1: Previous Homework */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <span className="w-[92px] shrink-0 text-[12px] font-black text-[#3F3F46]">
                            ① 이전 과제
                          </span>
                          <div className="flex-1 grid grid-cols-4 gap-1.5 max-w-[420px]">
                            {HOMEWORK_OPTIONS.map((hw) => {
                              const active = d.homework_status === hw;
                              return (
                                <button
                                  key={hw}
                                  type="button"
                                  onClick={() => patchRow(stu.id, { homework_status: hw })}
                                  className={`py-2 rounded-xl text-[12.5px] font-black border transition-all cursor-pointer ${
                                    active
                                      ? hw === "done"
                                        ? "bg-[#111113] text-white border-[#111113]"
                                        : hw === "none"
                                          ? "bg-[#52525B] text-white border-[#52525B]"
                                          : "bg-rose-600 text-white border-rose-600"
                                      : "bg-white text-[#52525B] border-[#D4D4D8] hover:border-[#111113]"
                                  }`}
                                >
                                  {HOMEWORK_META[hw].label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* STEP 2: Clinic Grade + 4 Follow-up Options (when C or incomplete) */}
                        <div className="space-y-2">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <span className="w-[92px] shrink-0 text-[12px] font-black text-[#3F3F46]">
                              ② 클리닉
                            </span>
                            <div className="flex-1 grid grid-cols-4 gap-1.5 max-w-[460px]">
                              {CLINIC_OPTIONS.map((gr) => {
                                const active = d.clinic_grade === gr;
                                const label =
                                  gr === "A"
                                    ? "A 우수"
                                    : gr === "B"
                                      ? "B 양호"
                                      : gr === "C"
                                        ? "C 미흡"
                                        : "미완료";
                                return (
                                  <button
                                    key={gr}
                                    type="button"
                                    onClick={() => patchRow(stu.id, { clinic_grade: gr })}
                                    className={`py-2 rounded-xl text-[12.5px] font-black border transition-all cursor-pointer ${
                                      active
                                        ? gr === "A"
                                          ? "bg-emerald-600 text-white border-emerald-600"
                                          : gr === "B"
                                            ? "bg-[#111113] text-white border-[#111113]"
                                            : "bg-rose-600 text-white border-rose-600"
                                        : "bg-white text-[#52525B] border-[#D4D4D8] hover:border-[#111113]"
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {needsClinicFollowup && (
                            <div className="sm:ml-[100px] p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                              <div className="text-[12px] font-black text-amber-950">
                                ⚠ 클리닉 {d.clinic_grade === "incomplete" ? "미완료" : "C등급"} → 보완 방식을 선택해 주세요 (필수)
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {CLINIC_FOLLOWUP_OPTIONS.map((opt) => {
                                  const selected = d.followup_plan === opt.key;
                                  return (
                                    <button
                                      key={opt.key}
                                      type="button"
                                      onClick={() =>
                                        patchRow(stu.id, { followup_plan: opt.key })
                                      }
                                      className={`px-3 py-1.5 rounded-xl text-[12px] font-black border transition-all cursor-pointer ${
                                        selected
                                          ? "bg-[#111113] text-white border-[#111113]"
                                          : "bg-white text-amber-950 border-amber-300 hover:border-[#111113]"
                                      }`}
                                    >
                                      {selected ? "✓ " : ""}
                                      {opt.label}
                                    </button>
                                  );
                                })}

                                {d.followup_plan === "custom_date" && (
                                  <div className="inline-flex items-center gap-1.5 ml-1">
                                    <input
                                      type="date"
                                      value={d.makeup_date}
                                      onChange={(e) =>
                                        patchRow(stu.id, { makeup_date: e.target.value })
                                      }
                                      className={`px-2.5 py-1 rounded-lg border text-[12.5px] font-bold bg-white outline-none ${
                                        d.makeup_date ? "border-[#111113]" : "border-rose-500"
                                      }`}
                                    />
                                    {d.makeup_date && (
                                      <span className="text-[11.5px] font-black text-amber-900">
                                        ({formatKoreanShortDate(d.makeup_date)})
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* STEP 3: Comment Memo + Addable Custom Phrase Chips */}
                        <div className="space-y-2">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <span className="w-[92px] shrink-0 text-[12px] font-black text-[#3F3F46]">
                              ③ 코멘트 메모
                            </span>
                            <div className="flex-1 flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                value={d.memo}
                                onChange={(e) => patchRow(stu.id, { memo: e.target.value })}
                                placeholder="클리닉·과제 코멘트 입력 → 학부모 피드백에 자연스러운 문장으로 자동 연동"
                                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFB] focus:bg-white focus:border-[#111113] text-[12.5px] outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenPreset(
                                    isPresetOpenHere && openPreset?.category === "homework"
                                      ? null
                                      : { studentId: stu.id, category: "homework" }
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-[11.5px] font-bold cursor-pointer ${
                                  isPresetOpenHere && openPreset?.category === "homework"
                                    ? "bg-[#111113] text-white border-[#111113]"
                                    : "border-[#D4D4D8] hover:border-[#111113] bg-white text-[#3F3F46]"
                                }`}
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                과제 문구
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenPreset(
                                    isPresetOpenHere && openPreset?.category === "clinic"
                                      ? null
                                      : { studentId: stu.id, category: "clinic" }
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-[11.5px] font-bold cursor-pointer ${
                                  isPresetOpenHere && openPreset?.category === "clinic"
                                    ? "bg-[#111113] text-white border-[#111113]"
                                    : "border-[#D4D4D8] hover:border-[#111113] bg-white text-[#3F3F46]"
                                }`}
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                클리닉 문구
                              </button>
                            </div>
                          </div>

                          {isPresetOpenHere && openPreset && (
                            <div className="sm:ml-[100px] p-3.5 rounded-xl bg-[#FAFAFB] border border-[#E4E4E7] space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-[11.5px] font-black text-[#111113]">
                                  {openPreset.category === "homework"
                                    ? "자주 쓰는 과제 문구 (클릭해서 추가/해제 · 새 문구 등록 가능)"
                                    : "자주 쓰는 클리닉 문구 (클릭해서 추가/해제 · 새 문구 등록 가능)"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setOpenPreset(null)}
                                  className="text-[#71717A] hover:text-[#111113] cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {(openPreset.category === "homework"
                                  ? DEFAULT_HOMEWORK_PRESETS
                                  : DEFAULT_CLINIC_PRESETS
                                ).map((phrase) => {
                                  const selected = d.memo.includes(phrase);
                                  return (
                                    <button
                                      key={phrase}
                                      type="button"
                                      onClick={() => toggleMemoPhrase(stu.id, phrase)}
                                      className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium border text-left transition-colors cursor-pointer ${
                                        selected
                                          ? "bg-[#111113] text-white border-[#111113]"
                                          : "bg-white text-[#3F3F46] border-[#E4E4E7] hover:border-[#111113]"
                                      }`}
                                    >
                                      {selected ? "✓ " : "+ "}
                                      {phrase}
                                    </button>
                                  );
                                })}
                                {customPresets[openPreset.category].map((phrase) => {
                                  const selected = d.memo.includes(phrase);
                                  return (
                                    <div
                                      key={phrase}
                                      className={`inline-flex items-center rounded-lg border overflow-hidden ${
                                        selected
                                          ? "bg-[#111113] text-white border-[#111113]"
                                          : "bg-indigo-50/70 text-indigo-950 border-indigo-200"
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => toggleMemoPhrase(stu.id, phrase)}
                                        className="px-2.5 py-1.5 text-[11.5px] font-semibold text-left cursor-pointer"
                                      >
                                        {selected ? "✓ " : "+ "}
                                        {phrase}
                                      </button>
                                      <button
                                        type="button"
                                        title="커스텀 문구 삭제"
                                        onClick={() =>
                                          handleDeleteCustomPreset(openPreset.category, phrase)
                                        }
                                        className={`px-1.5 py-1.5 cursor-pointer ${
                                          selected
                                            ? "text-white/70 hover:text-white"
                                            : "text-indigo-400 hover:text-rose-600"
                                        }`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Add new custom phrase form (persisted to Supabase) */}
                              <div className="flex items-center gap-1.5 pt-2 border-t border-[#E4E4E7]">
                                <input
                                  type="text"
                                  value={newPresetText}
                                  onChange={(e) => setNewPresetText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleAddCustomPreset(openPreset.category, stu.id);
                                    }
                                  }}
                                  placeholder={
                                    openPreset.category === "homework"
                                      ? "새 과제 문구 입력 후 추가 (예: 오답 노트 정리가 매우 깔끔함)"
                                      : "새 클리닉 문구 입력 후 추가 (예: 해석 시 구문분석 어려워해 1:1 첨삭)"
                                  }
                                  className="flex-1 px-3 py-1.5 rounded-lg border border-[#D4D4D8] bg-white text-[12px] outline-none focus:border-[#111113]"
                                />
                                <button
                                  type="button"
                                  disabled={savingPreset || !newPresetText.trim()}
                                  onClick={() =>
                                    handleAddCustomPreset(openPreset.category, stu.id)
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111113] hover:bg-[#27272A] disabled:opacity-40 text-white text-[11.5px] font-bold cursor-pointer shrink-0"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  문구 추가
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                  </div>
                </article>
              );
            })}

            {/* Compact summary of absent students in Clinic tab */}
            {classStudents.filter((s) => getRowDraft(s.id).attendance === "absent").length > 0 && (
              <div className="bg-rose-50/50 border border-rose-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-rose-900">
                    결석 학생 (
                    {classStudents.filter((s) => getRowDraft(s.id).attendance === "absent").length}
                    명 · 보충 자동 등록됨):
                  </span>
                  {classStudents
                    .filter((s) => getRowDraft(s.id).attendance === "absent")
                    .map((s) => (
                      <span
                        key={s.id}
                        className="px-2 py-0.5 rounded-md bg-white border border-rose-200 font-bold text-rose-800"
                      >
                        {s.name}
                      </span>
                    ))}
                </div>
                <button
                  type="button"
                  onClick={() => setBoardTab("attendance")}
                  className="font-bold text-rose-700 hover:text-rose-950 underline cursor-pointer"
                >
                  출결 탭에서 수정
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── Pre-Enrollment Students Excluded Automatically ── */}
      {preEnrollmentStudents.length > 0 && (
        <section className="bg-[#FAFAFB] border border-[#E4E4E7] rounded-2xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-black text-[#52525B]">
                첫 등원 전 학생 ({preEnrollmentStudents.length}명 · 오늘 출결·클리닉 자동 제외)
              </span>
            </div>
            <Link
              href="/admin/students"
              className="text-[11.5px] font-bold text-[#71717A] hover:text-[#111113]"
            >
              첫 등원일 수정 →
            </Link>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {preEnrollmentStudents.map(({ student: s, firstDayLabel }) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E4E4E7] text-[12px] text-[#52525B]"
              >
                <span className="font-bold text-[#111113]">{s.name}</span>
                <span className="text-[11px] text-[#71717A]">
                  ({normalizeClassName(s.class_name)} · {firstDayLabel} 첫 등원 예정)
                </span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* ── Sticky Floating Bulk Save Button ── */}
      {dirtyStudentIds.length > 0 && (
        <div className="fixed bottom-16 md:bottom-5 right-4 sm:right-6 z-40">
          <button
            type="button"
            onClick={() => handleBulkSave(false, boardTab)}
            disabled={bulkSaving}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#111113] hover:bg-[#27272A] text-white text-[13.5px] font-black shadow-xl border border-white/15 cursor-pointer transition-transform active:scale-95"
          >
            <Save className="w-4 h-4" />
            {bulkSaving
              ? "저장 중..."
              : boardTab === "attendance"
                ? `출결 ${dirtyStudentIds.length}명 한 번에 저장`
                : boardTab === "vocab"
                  ? `단어 점수 ${dirtyStudentIds.length}명 한 번에 저장`
                  : `과제·클리닉 ${dirtyStudentIds.length}명 한 번에 저장`}
          </button>
        </div>
      )}
    </div>
  );
}
