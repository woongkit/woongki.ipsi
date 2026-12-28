"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  MessageSquare,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  getClassesForDate,
  getLocalTodayIso,
  getWeekLabelForDate,
  normalizeClassName,
  WK_CLASSES,
} from "@/lib/classes";
import {
  applyClinicFollowupToMemo,
  buildAutoWeeklyFeedback,
  buildSmsUrl,
  buildVocabPrintHref,
  CLINIC_FOLLOWUP_OPTIONS,
  CLINIC_GRADE_META,
  ClinicFollowupPlan,
  ClinicGrade,
  compareRetestEntries,
  DailyRecord,
  detectClinicFollowup,
  formatKoreanPhone,
  formatKoreanShortDate,
  getRetestStatusMeta,
  getSmsByteLength,
  getStudentDateStatus,
  HOMEWORK_META,
  HomeworkStatus,
  isRetestTargetRecord,
  isVocabNotTaken,
  resolveRecordVocabRange,
  RetestBucket,
  RetestStatusMeta,
  WkStudentRow,
} from "@/lib/wk-ops";
import {
  buildStudentOmrAnalytics,
  type OmrSubmissionRow,
} from "@/lib/omr-sets";

type SubTab = "retest" | "feedback";

interface ClinicDraft {
  vocab_score: number;
  homework_status: HomeworkStatus;
  clinic_grade: ClinicGrade;
  retest_date: string;
  makeup_date: string;
  weekend_summon: boolean;
  weekend_completed: boolean;
  memo: string;
}

interface RetestDraft {
  vocab_range: string;
  retest_date: string;
  retest_score: string;
  retest2_date: string;
  retest2_score: string;
  retest_completed: boolean;
  retest_reason: string;
}

interface FeedbackEditDraft {
  attitude: string;
  diagnosis: string;
  prescription: string;
}

const REASON_PRESETS = [
  "오답 5번씩 정리 완료",
  "구두 재시험 통과",
  "예문·유의어 추가 암기 완료",
  "다음 수업 전 추가 재시험 예정",
];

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

export default function AdminClinicHubPage() {
  const supabase = createClient();
  const [tab, setTab] = useState<SubTab>("feedback");
  const [students, setStudents] = useState<WkStudentRow[]>([]);
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const [omrSubmissions, setOmrSubmissions] = useState<OmrSubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedClass, setSelectedClass] = useState("today");
  const [recordDate, setRecordDate] = useState(() => getLocalTodayIso());
  const [weekLabel, setWeekLabel] = useState(() => getWeekLabelForDate(getLocalTodayIso()));
  const dayInfo = useMemo(() => getClassesForDate(recordDate), [recordDate]);

  const [clinicDrafts, setClinicDrafts] = useState<Record<string, ClinicDraft>>({});
  const [retestDrafts, setRetestDrafts] = useState<Record<string, RetestDraft>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, FeedbackEditDraft>>({});
  const [editingFeedbackId, setEditingFeedbackId] = useState<string | null>(null);
  const [smsModal, setSmsModal] = useState<{
    studentId: string;
    rec: DailyRecord;
    phone: string;
    body: string;
  } | null>(null);
  const [smsSending, setSmsSending] = useState(false);
  const [retestStatusFilter, setRetestStatusFilter] = useState<"all" | RetestBucket>("all");
  const [retestClassFilter, setRetestClassFilter] = useState<string>("all");
  const [showCompletedBucket, setShowCompletedBucket] = useState(true);
  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [variantOffsets, setVariantOffsets] = useState<Record<string, number>>({});
  const [origin, setOrigin] = useState("");
  const [openPreset, setOpenPreset] = useState<{ studentId: string; category: PresetCategory } | null>(null);
  const [customPresets, setCustomPresets] = useState<{ homework: string[]; clinic: string[] }>({
    homework: [],
    clinic: [],
  });
  const [newPresetText, setNewPresetText] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
      const sp = new URLSearchParams(window.location.search);
      const initialTab = sp.get("tab");
      if (initialTab === "retest" || initialTab === "feedback") {
        setTab(initialTab);
      }
    }
    try {
      const raw = window.localStorage.getItem(CUSTOM_PRESETS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setCustomPresets({
          homework: Array.isArray(parsed?.homework) ? parsed.homework : [],
          clinic: Array.isArray(parsed?.clinic) ? parsed.clinic : [],
        });
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function saveCustomPresets(next: { homework: string[]; clinic: string[] }) {
    setCustomPresets(next);
    try {
      window.localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  function addCustomPreset(category: PresetCategory) {
    const text = newPresetText.trim();
    if (!text) return;
    const baseList = category === "homework" ? DEFAULT_HOMEWORK_PRESETS : DEFAULT_CLINIC_PRESETS;
    if (baseList.includes(text) || customPresets[category].includes(text)) {
      toast("이미 등록된 문구입니다.");
      return;
    }
    const next = {
      ...customPresets,
      [category]: [...customPresets[category], text],
    };
    saveCustomPresets(next);
    setNewPresetText("");
    toast.success("자주 쓰는 문구에 추가했습니다.");
  }

  function removeCustomPreset(category: PresetCategory, phrase: string) {
    const next = {
      ...customPresets,
      [category]: customPresets[category].filter((p) => p !== phrase),
    };
    saveCustomPresets(next);
  }

  function toggleMemoPhrase(studentId: string, phrase: string) {
    const prev = getClinicDraft(studentId).memo.trim();
    const parts = prev
      ? prev
          .split(" / ")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const exists = parts.includes(phrase);
    const nextParts = exists ? parts.filter((p) => p !== phrase) : [...parts, phrase];
    patchClinic(studentId, { memo: nextParts.join(" / ") });
  }

  useEffect(() => {
    async function load() {
      const [{ data: stuData }, recRes, omrRes] = await Promise.all([
        supabase.from("students").select("*").order("class_name", { ascending: true }),
        fetch("/api/admin/daily-records"),
        fetch("/api/omr", { cache: "no-store" }),
      ]);
      setStudents((stuData as WkStudentRow[]) || []);
      if (recRes.ok) {
        const j = await recRes.json();
        setRecords(j.records || []);
      }
      if (omrRes.ok) {
        const o = await omrRes.json();
        setOmrSubmissions((o.submissions as OmrSubmissionRow[]) || []);
      }
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredStudents = useMemo(
    () =>
      students.filter((s) => {
        const cls = normalizeClassName(s.class_name);
        const matchesClass =
          selectedClass === "today"
            ? dayInfo.classIds.length === 0
              ? true
              : dayInfo.classIds.includes(cls)
            : selectedClass === "all"
              ? true
              : cls === selectedClass;
        if (!matchesClass) return false;
        const hasRecOnDate = records.some(
          (r) => r.student_id === s.id && r.record_date === recordDate
        );
        if (getStudentDateStatus(s, recordDate).status === "before_start" && !hasRecOnDate) {
          return false;
        }
        return true;
      }),
    [students, selectedClass, dayInfo, recordDate, records]
  );

  function getRecord(studentId: string): DailyRecord | undefined {
    return (
      records.find((r) => r.student_id === studentId && r.record_date === recordDate) ||
      records
        .filter((r) => r.student_id === studentId && r.week_label === weekLabel)
        .sort((a, b) => b.record_date.localeCompare(a.record_date))[0]
    );
  }

  function getClinicDraft(studentId: string): ClinicDraft {
    if (clinicDrafts[studentId]) return clinicDrafts[studentId];
    const rec = getRecord(studentId);
    if (rec) {
      return {
        vocab_score: rec.vocab_score,
        homework_status: rec.homework_status,
        clinic_grade: rec.clinic_grade,
        retest_date: rec.retest_date || "",
        makeup_date: rec.makeup_date || "",
        weekend_summon: rec.weekend_summon,
        weekend_completed: rec.weekend_completed,
        memo: rec.memo || "",
      };
    }
    return {
      vocab_score: 95,
      homework_status: recordDate === "2026-12-21" ? "none" : "done",
      clinic_grade: "A",
      retest_date: "",
      makeup_date: "",
      weekend_summon: false,
      weekend_completed: false,
      memo: "",
    };
  }

  function patchClinic(studentId: string, patch: Partial<ClinicDraft>) {
    const prev = getClinicDraft(studentId);
    const next = { ...prev, ...patch };
    if (
      patch.weekend_summon === undefined &&
      (patch.vocab_score !== undefined ||
        patch.homework_status !== undefined ||
        patch.clinic_grade !== undefined)
    ) {
      next.weekend_summon =
        next.vocab_score < 90 ||
        next.homework_status === "partial" ||
        next.homework_status === "missing" ||
        next.clinic_grade === "C" ||
        next.clinic_grade === "incomplete";
    }
    setClinicDrafts((d) => ({ ...d, [studentId]: next }));
  }

  async function saveClinic(stu: WkStudentRow) {
    const d = getClinicDraft(stu.id);
    const existing = getRecord(stu.id);
    const score = Math.max(0, Math.min(100, Number(d.vocab_score) || 0));
    setSavingId(stu.id);
    try {
      const res = await fetch("/api/admin/daily-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: stu.id,
          class_name: normalizeClassName(stu.class_name),
          record_date: existing?.record_date || recordDate,
          week_label: weekLabel,
          vocab_score: score,
          homework_status: d.homework_status,
          clinic_grade: d.clinic_grade,
          retest_required: score < 90,
          retest_date: d.retest_date || null,
          weekend_summon: d.weekend_summon,
          makeup_date: d.makeup_date || null,
          weekend_completed: d.weekend_completed,
          memo: d.memo,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "저장 실패");
        return;
      }
      setRecords((prev) => {
        const idx = prev.findIndex((r) => r.id === json.record.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = json.record;
          return next;
        }
        return [json.record, ...prev];
      });
      setClinicDrafts((prev) => {
        const c = { ...prev };
        delete c[stu.id];
        return c;
      });
      toast.success(
        score < 90
          ? `${stu.name} 저장 완료 · 90점 미만(단어 재시험 탭 자동 등록)`
          : `${stu.name} 클리닉 저장 완료`
      );
    } finally {
      setSavingId(null);
    }
  }

  const dirtyClinicStudents = useMemo(
    () => filteredStudents.filter((s) => Boolean(clinicDrafts[s.id])),
    [filteredStudents, clinicDrafts]
  );

  async function saveAllClinicDrafts() {
    if (dirtyClinicStudents.length === 0) return;
    setBulkSaving(true);
    try {
      const items = dirtyClinicStudents.map((stu) => {
        const d = getClinicDraft(stu.id);
        const existing = getRecord(stu.id);
        const score = Math.max(0, Math.min(100, Number(d.vocab_score) || 0));
        return {
          student_id: stu.id,
          class_name: normalizeClassName(stu.class_name),
          record_date: existing?.record_date || recordDate,
          week_label: weekLabel,
          vocab_score: score,
          homework_status: d.homework_status,
          clinic_grade: d.clinic_grade,
          retest_required: score < 90,
          retest_date: d.retest_date || null,
          weekend_summon: d.weekend_summon,
          makeup_date: d.makeup_date || null,
          weekend_completed: d.weekend_completed,
          memo: d.memo,
        };
      });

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
      setClinicDrafts((prev) => {
        const next = { ...prev };
        for (const stu of dirtyClinicStudents) delete next[stu.id];
        return next;
      });
      toast.success(`${dirtyClinicStudents.length}명의 클리닉 기록을 한 번에 저장했습니다.`);
    } finally {
      setBulkSaving(false);
    }
  }

  // Retest entries across ALL classes with 3-bucket classification & sorting
  const studentById = useMemo(() => {
    const map = new Map<string, WkStudentRow>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const allRetestEntries = useMemo(() => {
    const list: Array<{
      rec: DailyRecord;
      stu: WkStudentRow;
      meta: RetestStatusMeta;
      studentName: string;
    }> = [];
    for (const rec of records) {
      if (!isRetestTargetRecord(rec)) continue;
      const stu = studentById.get(rec.student_id);
      if (!stu) continue;
      list.push({
        rec,
        stu,
        meta: getRetestStatusMeta(rec, recordDate),
        studentName: stu.name,
      });
    }
    return list;
  }, [records, studentById, recordDate]);

  // Cross-class (반 상관 X) retest roster scheduled on recordDate (defaults to today)
  const todayScheduledRetestEntries = useMemo(() => {
    return allRetestEntries
      .filter((e) => e.meta.isScheduledOnDate)
      .sort(
        (a, b) =>
          Number(a.rec.retest_completed) - Number(b.rec.retest_completed) ||
          normalizeClassName(a.rec.class_name).localeCompare(
            normalizeClassName(b.rec.class_name)
          ) ||
          a.studentName.localeCompare(b.studentName, "ko") ||
          b.rec.record_date.localeCompare(a.rec.record_date)
      );
  }, [allRetestEntries]);

  const classFilteredRetestEntries = useMemo(() => {
    if (retestClassFilter === "all") return allRetestEntries;
    return allRetestEntries.filter(
      (e) => normalizeClassName(e.rec.class_name) === retestClassFilter
    );
  }, [allRetestEntries, retestClassFilter]);

  const groupedRetests = useMemo(() => {
    const needsSchedule = classFilteredRetestEntries
      .filter((e) => e.meta.bucket === "needs_schedule")
      .sort((a, b) => compareRetestEntries(a, b, recordDate));
    const pending = classFilteredRetestEntries
      .filter((e) => e.meta.bucket === "pending")
      .sort((a, b) => compareRetestEntries(a, b, recordDate));
    const completed = classFilteredRetestEntries
      .filter((e) => e.meta.bucket === "completed")
      .sort((a, b) => compareRetestEntries(a, b, recordDate));
    return { needsSchedule, pending, completed };
  }, [classFilteredRetestEntries, recordDate]);

  const pendingRetestCount = useMemo(
    () => allRetestEntries.filter((e) => !e.rec.retest_completed).length,
    [allRetestEntries]
  );

  async function handleCopyTodayRetestRoster() {
    if (todayScheduledRetestEntries.length === 0) return;
    const dateLabel = formatKoreanShortDate(recordDate) || recordDate;
    const pendingItems = todayScheduledRetestEntries.filter((e) => !e.rec.retest_completed);
    const doneItems = todayScheduledRetestEntries.filter((e) => e.rec.retest_completed);
    const lines = [
      `[${dateLabel} 당일 단어 재시험 대상자 · 전체 반 (${todayScheduledRetestEntries.length}명)]`,
      ...pendingItems.map((e) => {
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
    if (doneItems.length > 0) {
      lines.push(
        `— 완료 (${doneItems.length}명): ${doneItems
          .map((e) => `[${normalizeClassName(e.rec.class_name)}] ${e.stu.name}`)
          .join(", ")}`
      );
    }
    await navigator.clipboard.writeText(lines.join("\n"));
    toast.success(`${dateLabel} 당일 단어 재시험 명단을 복사했습니다.`);
  }

  function getRetestDraft(rec: DailyRecord): RetestDraft {
    if (retestDrafts[rec.id]) return retestDrafts[rec.id];
    return {
      vocab_range: resolveRecordVocabRange(rec),
      retest_date: rec.retest_date || "",
      retest_score: rec.retest_score !== null && rec.retest_score !== undefined ? String(rec.retest_score) : "",
      retest2_date: rec.retest2_date || "",
      retest2_score: rec.retest2_score !== null && rec.retest2_score !== undefined ? String(rec.retest2_score) : "",
      retest_completed: Boolean(rec.retest_completed),
      retest_reason: rec.retest_reason || "",
    };
  }

  function patchRetest(rec: DailyRecord, patch: Partial<RetestDraft>) {
    const prev = getRetestDraft(rec);
    const next = { ...prev, ...patch };
    if (patch.retest_score !== undefined && patch.retest_score !== "" && Number(patch.retest_score) >= 90) {
      next.retest_completed = true;
    }
    if (patch.retest2_score !== undefined && patch.retest2_score !== "" && Number(patch.retest2_score) >= 90) {
      next.retest_completed = true;
    }
    setRetestDrafts((d) => ({ ...d, [rec.id]: next }));
  }

  async function saveRetest(rec: DailyRecord, studentName: string) {
    const d = getRetestDraft(rec);
    const parsedScore = d.retest_score.trim() === "" ? null : Math.max(0, Math.min(100, Number(d.retest_score)));
    const parsedScore2 = d.retest2_score.trim() === "" ? null : Math.max(0, Math.min(100, Number(d.retest2_score)));
    const passedByScore =
      (parsedScore !== null && parsedScore >= 90) ||
      (parsedScore2 !== null && parsedScore2 >= 90);
    if (d.retest_completed && !passedByScore && !d.retest_reason.trim()) {
      toast.error("90점 미만 완료 시 사유(예: 오답 5번씩 정리)를 입력해 주세요.");
      return;
    }
    setSavingId(rec.id);
    try {
      const res = await fetch("/api/admin/daily-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: rec.student_id,
          class_name: rec.class_name,
          record_date: rec.record_date,
          week_label: rec.week_label,
          vocab_range: d.vocab_range.trim() || null,
          retest_required: true,
          retest_date: d.retest_date || null,
          retest_score: parsedScore,
          retest2_date: d.retest2_date || null,
          retest2_score: parsedScore2,
          retest_completed: d.retest_completed,
          retest_reason: d.retest_reason,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "저장 실패");
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === json.record.id ? json.record : r)));
      setRetestDrafts((prev) => {
        const c = { ...prev };
        delete c[rec.id];
        return c;
      });
      toast.success(`${studentName} 단어 재시험 저장 완료`);
    } finally {
      setSavingId(null);
    }
  }

  async function saveScheduleDate(
    rec: DailyRecord,
    studentName: string,
    field: "retest_date" | "retest2_date" | "makeup_date",
    value: string
  ) {
    setSavingId(`${rec.id}-${field}`);
    try {
      const res = await fetch("/api/admin/daily-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: rec.student_id,
          class_name: rec.class_name,
          record_date: rec.record_date,
          week_label: rec.week_label,
          [field]: value || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "일자 저장 실패");
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === json.record.id ? json.record : r)));
      const label =
        field === "retest_date"
          ? "재시험 일자"
          : field === "retest2_date"
            ? "재재시 일자"
            : "보완 일자";
      toast.success(
        value
          ? `${studentName} ${label}(${formatKoreanShortDate(value)}) 반영 완료`
          : `${studentName} ${label} 해제 완료`
      );
    } finally {
      setSavingId(null);
    }
  }

  async function saveFollowupPlan(
    rec: DailyRecord,
    studentName: string,
    plan: Exclude<ClinicFollowupPlan, "">
  ) {
    setSavingId(`${rec.id}-followup`);
    try {
      const nextMemo = applyClinicFollowupToMemo(rec.memo || "", plan);
      const nextMakeupDate = plan === "custom_date" ? rec.makeup_date || null : null;
      const res = await fetch("/api/admin/daily-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: rec.student_id,
          class_name: rec.class_name,
          record_date: rec.record_date,
          week_label: rec.week_label,
          memo: nextMemo,
          makeup_date: nextMakeupDate,
          weekend_summon: false,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "보완 방식 저장 실패");
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === json.record.id ? json.record : r)));
      const optLabel =
        CLINIC_FOLLOWUP_OPTIONS.find((o) => o.key === plan)?.label || "보완 방식";
      toast.success(`${studentName} 클리닉 보완 방식 → [${optLabel}] 반영`);
    } finally {
      setSavingId(null);
    }
  }

  async function saveCustomFeedback(
    rec: DailyRecord,
    studentName: string,
    draft: FeedbackEditDraft | null
  ) {
    setSavingId(`fb-${rec.id}`);
    try {
      const res = await fetch("/api/admin/daily-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: rec.student_id,
          class_name: rec.class_name,
          record_date: rec.record_date,
          week_label: rec.week_label,
          feedback_attitude: draft ? draft.attitude : null,
          feedback_diagnosis: draft ? draft.diagnosis : null,
          feedback_prescription: draft ? draft.prescription : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "피드백 저장 실패");
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === json.record.id ? json.record : r)));
      setEditingFeedbackId(null);
      setFeedbackDrafts((prev) => {
        const next = { ...prev };
        delete next[rec.id];
        return next;
      });
      toast.success(
        draft
          ? `${studentName} 피드백 저장 완료 (카톡·학부모 리포트 동시 반영)`
          : `${studentName} 자동 생성 문구로 복원 완료`
      );
    } finally {
      setSavingId(null);
    }
  }

  async function toggleFeedbackSent(rec: DailyRecord, studentName: string, nextSent: boolean) {
    setSavingId(`sent-${rec.id}`);
    try {
      const res = await fetch("/api/admin/daily-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: rec.student_id,
          class_name: rec.class_name,
          record_date: rec.record_date,
          week_label: rec.week_label,
          feedback_sent: nextSent,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "전송 상태 변경 실패");
        return;
      }
      setRecords((prev) => prev.map((r) => (r.id === json.record.id ? json.record : r)));
      if (smsModal && smsModal.rec.id === json.record.id) {
        setSmsModal((prev) => (prev ? { ...prev, rec: json.record } : null));
      }
      toast.success(
        nextSent ? `${studentName} 피드백 전송 완료 표시됨` : `${studentName} 미전송 상태로 변경됨`
      );
    } finally {
      setSavingId(null);
    }
  }

  function buildStudentFeedbackBundle(stu: WkStudentRow) {
    const cls = normalizeClassName(stu.class_name);
    const stuRecs = records.filter((r) => r.student_id === stu.id);
    const omrInfo = buildStudentOmrAnalytics({
      studentName: stu.name,
      className: cls,
      allSubmissions: omrSubmissions,
      targetDate: recordDate,
    });
    const vOffset = variantOffsets[stu.id] || 0;
    const reportPath = `/r/${stu.id}`;
    const reportUrl = origin ? `${origin}${reportPath}` : reportPath;
    const fb = buildAutoWeeklyFeedback({
      studentName: stu.name,
      className: cls,
      weekLabel,
      records: stuRecs,
      targetDate: recordDate,
      variantOffset: vOffset,
      reportUrl,
      omrSummary: omrInfo.forTargetDate,
    });
    return { cls, omrInfo, vOffset, reportPath, reportUrl, fb };
  }

  function openFeedbackSmsModal(stu: WkStudentRow) {
    const { fb } = buildStudentFeedbackBundle(stu);
    if (!fb.latest || !fb.fullKakaoText) {
      toast.error(`${stu.name} 학생의 ${formatKoreanShortDate(recordDate) || recordDate} 출결·클리닉 기록이 먼저 필요합니다.`);
      return;
    }
    setSmsModal({
      studentId: stu.id,
      rec: fb.latest,
      phone: formatKoreanPhone(stu.parent_phone),
      body: fb.fullKakaoText,
    });
  }

  async function persistParentPhoneIfChanged(stu: WkStudentRow, rawPhone: string): Promise<string> {
    const formatted = formatKoreanPhone(rawPhone);
    const current = formatKoreanPhone(stu.parent_phone);
    if (formatted && formatted !== current) {
      const res = await fetch(`/api/admin/students/${stu.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parent_phone: formatted }),
      });
      if (res.ok) {
        setStudents((prev) =>
          prev.map((s) => (s.id === stu.id ? { ...s, parent_phone: formatted } : s))
        );
      }
    }
    return formatted;
  }

  async function handleLaunchFeedbackSms() {
    if (!smsModal) return;
    const stu = students.find((s) => s.id === smsModal.studentId);
    if (!stu) return;
    const digits = smsModal.phone.replace(/\D/g, "");
    if (digits.length < 10) {
      toast.error("학부모님 휴대폰 번호를 정확히 입력해 주세요.");
      return;
    }
    setSmsSending(true);
    try {
      const formatted = await persistParentPhoneIfChanged(stu, smsModal.phone);
      const smsUrl = buildSmsUrl(formatted, smsModal.body);
      window.location.href = smsUrl;
      await toggleFeedbackSent(smsModal.rec, stu.name, true);
    } finally {
      setSmsSending(false);
    }
  }

  async function handleCopyFromSmsModal(markSent: boolean) {
    if (!smsModal) return;
    const stu = students.find((s) => s.id === smsModal.studentId);
    if (!stu) return;
    await navigator.clipboard.writeText(smsModal.body);
    if (markSent) {
      await persistParentPhoneIfChanged(stu, smsModal.phone);
      await toggleFeedbackSent(smsModal.rec, stu.name, true);
    } else {
      toast.success(`${stu.name} 피드백 문구가 복사되었습니다.`);
    }
  }

  function jumpToNextUnsentFromModal() {
    if (!smsModal) return;
    const bundles = filteredStudents
      .map((s) => ({ stu: s, ...buildStudentFeedbackBundle(s) }))
      .filter((b) => Boolean(b.fb.latest && b.fb.fullKakaoText));
    const curIdx = bundles.findIndex((b) => b.stu.id === smsModal.studentId);
    const ordered = curIdx >= 0 ? [...bundles.slice(curIdx + 1), ...bundles.slice(0, curIdx)] : bundles;
    const nextUnsent = ordered.find((b) => !b.fb.latest?.feedback_sent);
    if (!nextUnsent) {
      toast.success("현재 필터의 모든 학생 피드백 전송이 완료되었습니다!");
      setSmsModal(null);
      return;
    }
    openFeedbackSmsModal(nextUnsent.stu);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="w-5 h-5 text-emerald-600" />
            <div>
              <h1 className="text-lg font-black text-slate-900">학부모 피드백 &amp; 단어 재시험</h1>
              <p className="text-xs text-slate-500">
                오늘의 수업 보드(/admin) 입력 기록 기반 자동 피드백 · 순차 문자 발송 · 90점 미만 재시험 처리
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/admin">
              <Button size="sm" className="gap-1 bg-[#111113] hover:bg-[#27272A] text-white text-xs font-bold">
                <ArrowLeft className="w-3.5 h-3.5" /> 출결·단어·클리닉 입력 보드
              </Button>
            </Link>
            <Link href="/admin/vocab-check">
              <Button variant="outline" size="sm" className="text-xs border-[#111113] text-[#111113] font-bold">
                단어 오답 QR
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        {/* Sub-Tabs + Global Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 gap-1">
            {[
              { id: "feedback", label: "학부모 피드백 · 문자 발송" },
              {
                id: "retest",
                label: `단어 재시험 관리${pendingRetestCount > 0 ? ` (${pendingRetestCount})` : ""}`,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as SubTab)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  tab === item.id
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tab === "feedback" && (
              <>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold bg-white"
                >
                  <option value="today">
                    {dayInfo.classIds.length > 0
                      ? `${dayInfo.dayLabel}요일 수업 반 (${dayInfo.classIds.join(" · ")})`
                      : `${dayInfo.dayLabel}요일 정규 수업 없음 (전체)`}
                  </option>
                  <option value="all">전체 반</option>
                  {WK_CLASSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id}{dayInfo.classIds.includes(c.id) ? " · 오늘 수업" : ""}
                    </option>
                  ))}
                </select>
                <select
                  value={weekLabel}
                  onChange={(e) => setWeekLabel(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white"
                >
                  <option value="12월 3주차">12월 3주차</option>
                  <option value="12월 4주차">12월 4주차</option>
                  <option value="1월 1주차">1월 1주차</option>
                  <option value="1월 2주차">1월 2주차</option>
                  <option value="1월 3주차">1월 3주차</option>
                  <option value="1월 4주차">1월 4주차</option>
                </select>
              </>
            )}
            <label className="inline-flex items-center gap-1.5 border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white">
              {tab === "retest" && (
                <span className="text-[11px] font-bold text-slate-500">기준일</span>
              )}
              <input
                type="date"
                value={recordDate}
                onChange={(e) => {
                  setRecordDate(e.target.value);
                  setWeekLabel(getWeekLabelForDate(e.target.value));
                }}
                className="bg-transparent text-xs font-semibold tabular-nums focus:outline-none"
              />
            </label>
          </div>
        </div>

        {loading ? (
          <Card className="bg-white rounded-2xl">
            <CardContent className="py-12 text-center text-xs text-slate-400">불러오는 중...</CardContent>
          </Card>
        ) : tab === "retest" ? (
          /* ===== TAB 2: VOCAB RETEST (Today Cross-Class + 3 Sorted Buckets: 일정 조율 필요 / 미완료 / 완료) ===== */
          (() => {
            const todayPendingCount = todayScheduledRetestEntries.filter(
              (e) => !e.rec.retest_completed
            ).length;
            const todayCompletedCount = todayScheduledRetestEntries.length - todayPendingCount;
            const dateShort = formatKoreanShortDate(recordDate) || recordDate;
            const isViewingToday = recordDate === todayIso;

            const renderRetestRow = (
              entry: {
                rec: DailyRecord;
                stu: WkStudentRow;
                meta: RetestStatusMeta;
                studentName: string;
              },
              keyPrefix: string
            ) => {
              const { rec, stu, meta } = entry;
              const d = getRetestDraft(rec);
              const scoreNum = d.retest_score.trim() === "" ? null : Number(d.retest_score);
              const score2Num = d.retest2_score.trim() === "" ? null : Number(d.retest2_score);
              const failedFirstRetest =
                scoreNum !== null && !Number.isNaN(scoreNum) && scoreNum < 90;
              const showRetest2Row =
                failedFirstRetest || Boolean(d.retest2_date) || d.retest2_score.trim() !== "";
              const passedByScore =
                (scoreNum !== null && scoreNum >= 90) ||
                (score2Num !== null && score2Num >= 90);
              const needsReason = d.retest_completed && !passedByScore;
              const needsDateHighlight = meta.bucket === "needs_schedule";
              const effectiveRange = d.vocab_range.trim() || resolveRecordVocabRange(rec);
              const printHref = buildVocabPrintHref({
                className: rec.class_name,
                rangeLabel: effectiveRange,
                tier: meta.isSecondAttempt ? "re2" : "re1",
              });

              return (
                <div
                  key={`${keyPrefix}-${rec.id}`}
                  className={`p-4 space-y-3 ${
                    rec.retest_completed ? "bg-slate-50/40" : "bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                        {normalizeClassName(rec.class_name)}
                      </span>
                      <span className="text-sm font-black text-slate-900">{stu.name}</span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {rec.week_label} ({formatKoreanShortDate(rec.record_date) || rec.record_date})
                      </span>
                      {effectiveRange && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-black">
                          <BookOpen className="w-3 h-3" />
                          {effectiveRange}
                        </span>
                      )}

                      {rec.attendance === "absent" ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                          결석 · 단어 보충
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200 text-[11px] font-bold tabular-nums">
                          1차 {rec.vocab_score}점
                        </span>
                      )}

                      {meta.bucket === "needs_schedule" && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-black">
                          {meta.failedFirstRetest ? "재재시 일정 조율 필요" : "일정 조율 필요"}
                        </span>
                      )}

                      {meta.bucket === "pending" && meta.scheduledDate && (
                        meta.isDueTodayPending ? (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[11px] font-black">
                            {isViewingToday ? "오늘 예정" : `${dateShort} 당일 예정`}
                          </span>
                        ) : meta.isOverdue ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[11px] font-black tabular-nums">
                            기한 경과 ({formatKoreanShortDate(meta.scheduledDate)})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-bold tabular-nums">
                            예정 {formatKoreanShortDate(meta.scheduledDate)}
                          </span>
                        )
                      )}

                      {meta.bucket === "completed" && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-black">
                          완료 ✓
                          {score2Num !== null
                            ? ` (재재시 ${score2Num}점)`
                            : scoreNum !== null
                              ? ` (재시 ${scoreNum}점)`
                              : ""}
                        </span>
                      )}

                      {failedFirstRetest && !d.retest_completed && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black tabular-nums">
                          재시 {scoreNum}점 미통과 · 재재시 대상
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <label className="flex items-center gap-1.5 border border-indigo-200 rounded-lg px-2 py-1 bg-indigo-50/40">
                        <span className="text-[11px] font-bold text-indigo-700 shrink-0">범위</span>
                        <input
                          type="text"
                          value={d.vocab_range}
                          onChange={(e) => patchRetest(rec, { vocab_range: e.target.value })}
                          placeholder="예: 워마 Day 04–06"
                          className="w-28 bg-transparent text-xs font-bold text-slate-900 focus:outline-none"
                        />
                      </label>

                      <Link
                        href={printHref}
                        title={`${effectiveRange || "단어"} 재시험지 출력`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-900 text-slate-700 hover:text-slate-900 text-[11px] font-bold"
                      >
                        <Printer className="w-3 h-3" />
                        출력
                      </Link>

                      <label
                        className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 border ${
                          needsDateHighlight && !failedFirstRetest
                            ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                            : "border-orange-200 bg-orange-50/50"
                        }`}
                      >
                        <span
                          className={`text-[11px] font-bold ${
                            needsDateHighlight && !failedFirstRetest
                              ? "text-amber-900"
                              : "text-orange-700"
                          }`}
                        >
                          재시일
                        </span>
                        <input
                          type="date"
                          value={d.retest_date}
                          onChange={(e) => patchRetest(rec, { retest_date: e.target.value })}
                          className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none"
                        />
                      </label>

                      <div className="flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1 bg-white">
                        <span className="text-[11px] text-slate-500">재시</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={d.retest_score}
                          onChange={(e) => patchRetest(rec, { retest_score: e.target.value })}
                          placeholder="-"
                          className="w-11 text-center font-bold focus:outline-none"
                        />
                        <span className="text-[11px] text-slate-400">/ 100</span>
                      </div>

                      <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => patchRetest(rec, { retest_completed: true })}
                          className={`px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            d.retest_completed ? "bg-slate-900 text-white" : "bg-white text-slate-500"
                          }`}
                        >
                          완료
                        </button>
                        <button
                          type="button"
                          onClick={() => patchRetest(rec, { retest_completed: false })}
                          className={`px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            !d.retest_completed ? "bg-orange-600 text-white" : "bg-white text-slate-500"
                          }`}
                        >
                          미완료
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={savingId === rec.id}
                        onClick={() => saveRetest(rec, stu.name)}
                        className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {savingId === rec.id ? "..." : "저장"}
                      </button>
                    </div>
                  </div>

                  {/* Re-retest (2nd Retest) Row when 1st retest score < 90 */}
                  {showRetest2Row && (
                    <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10.5px] font-black">
                          재재시 일정
                        </span>
                        <span className="font-bold text-rose-900">
                          {failedFirstRetest
                            ? `1차 재시험 ${scoreNum}점 미통과 → 재재시 일정·점수 입력 (학부모 피드백 자동 반영)`
                            : "2차 재시험(재재시) 일정 · 점수"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 bg-white border ${
                            needsDateHighlight && failedFirstRetest
                              ? "border-rose-500 ring-2 ring-rose-200"
                              : "border-rose-300"
                          }`}
                        >
                          <span className="text-[11px] font-bold text-rose-700">재재시일</span>
                          <input
                            type="date"
                            value={d.retest2_date}
                            onChange={(e) => patchRetest(rec, { retest2_date: e.target.value })}
                            className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none"
                          />
                        </label>
                        <div className="flex items-center gap-1.5 border border-rose-200 rounded-lg px-2.5 py-1 bg-white">
                          <span className="text-[11px] font-semibold text-rose-700">재재시</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={d.retest2_score}
                            onChange={(e) => patchRetest(rec, { retest2_score: e.target.value })}
                            placeholder="-"
                            className="w-11 text-center font-bold focus:outline-none"
                          />
                          <span className="text-[11px] text-slate-400">/ 100</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {(needsReason || d.retest_reason) && (
                    <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-orange-800">
                          90점 미만 완료 사유 (학부모 피드백에 자동 반영)
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {REASON_PRESETS.map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => patchRetest(rec, { retest_reason: p })}
                              className="px-2 py-0.5 rounded bg-white border border-orange-200 text-[10px] font-semibold text-orange-700 hover:bg-orange-100 cursor-pointer"
                            >
                              + {p}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={d.retest_reason}
                        onChange={(e) => patchRetest(rec, { retest_reason: e.target.value })}
                        placeholder="예: 오답 5번씩 정리 완료 후 구두 점검 통과"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-orange-200 rounded-lg focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            };

            const showNeedsSchedule =
              retestStatusFilter === "all" || retestStatusFilter === "needs_schedule";
            const showPending =
              retestStatusFilter === "all" || retestStatusFilter === "pending";
            const showCompleted =
              retestStatusFilter === "all" || retestStatusFilter === "completed";

            return (
              <div className="space-y-5">
                {/* 1. Cross-Class Today's Scheduled Retest Roster (반 상관 X) */}
                <Card className="bg-white border-2 border-indigo-200 rounded-2xl overflow-hidden shadow-xs">
                  <div className="px-4 sm:px-5 py-3.5 bg-indigo-50/80 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Calendar className="w-4 h-4 text-indigo-700 shrink-0" />
                      <h2 className="text-sm font-black text-indigo-950">
                        {isViewingToday ? `오늘 (${dateShort})` : dateShort} 당일 단어 재시험 대상자
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-700 text-white text-[10.5px] font-black">
                        전체 반 · 반 상관 X
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-900 text-[11px] font-bold tabular-nums">
                        총 {todayScheduledRetestEntries.length}명
                        {todayScheduledRetestEntries.length > 0 && (
                          <>
                            {" "}· 미완료{" "}
                            <span className="text-rose-600 font-black">{todayPendingCount}</span>
                            {todayCompletedCount > 0 && (
                              <>
                                {" "}/ 완료{" "}
                                <span className="text-emerald-700 font-black">
                                  {todayCompletedCount}
                                </span>
                              </>
                            )}
                          </>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isViewingToday && (
                        <button
                          type="button"
                          onClick={() => {
                            setRecordDate(todayIso);
                            setWeekLabel(getWeekLabelForDate(todayIso));
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white border border-indigo-300 text-indigo-800 text-[11px] font-bold hover:bg-indigo-100 cursor-pointer"
                        >
                          오늘({formatKoreanShortDate(todayIso)})로 이동
                        </button>
                      )}
                      {todayScheduledRetestEntries.length > 0 && (
                        <button
                          type="button"
                          onClick={handleCopyTodayRetestRoster}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-300 text-indigo-900 text-[11px] font-bold hover:bg-indigo-100 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          당일 명단 복사
                        </button>
                      )}
                    </div>
                  </div>
                  <CardContent className="p-0 divide-y divide-slate-100">
                    {todayScheduledRetestEntries.length === 0 ? (
                      <div className="py-6 px-5 text-center text-xs text-slate-500">
                        <strong>{dateShort}</strong>에 예정된 단어 재시험 대상자(전체 반)가 없습니다.
                        상단 날짜를 변경하면 다른 날짜의 예정자도 확인할 수 있습니다.
                      </div>
                    ) : (
                      todayScheduledRetestEntries.map((entry) => renderRetestRow(entry, "today"))
                    )}
                  </CardContent>
                </Card>

                {/* 2. Status Buckets Filter & Class Filter Bar */}
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          {
                            key: "all",
                            label: "전체",
                            count: classFilteredRetestEntries.length,
                            activeCls: "bg-slate-900 text-white border-slate-900",
                            idleCls: "bg-white text-slate-700 border-slate-200 hover:border-slate-400",
                          },
                          {
                            key: "needs_schedule",
                            label: "일정 조율 필요",
                            count: groupedRetests.needsSchedule.length,
                            activeCls: "bg-amber-600 text-white border-amber-600",
                            idleCls: "bg-amber-50 text-amber-900 border-amber-200 hover:border-amber-400",
                          },
                          {
                            key: "pending",
                            label: "미완료",
                            count: groupedRetests.pending.length,
                            activeCls: "bg-orange-600 text-white border-orange-600",
                            idleCls: "bg-orange-50 text-orange-800 border-orange-200 hover:border-orange-400",
                          },
                          {
                            key: "completed",
                            label: "완료",
                            count: groupedRetests.completed.length,
                            activeCls: "bg-emerald-700 text-white border-emerald-700",
                            idleCls: "bg-emerald-50 text-emerald-800 border-emerald-200 hover:border-emerald-400",
                          },
                        ] as const
                      ).map((pill) => (
                        <button
                          key={pill.key}
                          type="button"
                          onClick={() => setRetestStatusFilter(pill.key)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                            retestStatusFilter === pill.key ? pill.activeCls : pill.idleCls
                          }`}
                        >
                          {pill.label} ({pill.count})
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setRetestClassFilter("all")}
                        className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold border cursor-pointer ${
                          retestClassFilter === "all"
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-400"
                        }`}
                      >
                        전체 반 ({allRetestEntries.length})
                      </button>
                      {WK_CLASSES.map((c) => {
                        const cnt = allRetestEntries.filter(
                          (e) => normalizeClassName(e.rec.class_name) === c.id
                        ).length;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setRetestClassFilter(c.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold border cursor-pointer tabular-nums ${
                              retestClassFilter === c.id
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                            }`}
                          >
                            {c.id} ({cnt})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <p className="text-[11.5px] text-slate-500">
                    1차 단어 <strong>90점 미만 · 결석 보충</strong> 자동 등록 ·{" "}
                    <strong>일정 조율 필요 → 미완료(당일·기한경과·예정순) → 완료</strong> 순서로 자동 정렬됩니다.
                  </p>
                </div>

                {/* 3. Bucket 1: 일정 조율 필요 */}
                {showNeedsSchedule && (
                  <Card className="bg-white border-amber-200 rounded-2xl overflow-hidden">
                    <div className="px-4 sm:px-5 py-3 bg-amber-50/90 border-b border-amber-200 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-700" />
                        <h3 className="text-[13px] font-black text-amber-950">
                          일정 조율 필요 ({groupedRetests.needsSchedule.length}명)
                        </h3>
                      </div>
                      <span className="text-[11px] font-semibold text-amber-800">
                        재시험·재재시 날짜 미정 — 날짜 입력 후 저장하면 &apos;미완료&apos;로 자동 이동
                      </span>
                    </div>
                    <CardContent className="p-0 divide-y divide-slate-100">
                      {groupedRetests.needsSchedule.length === 0 ? (
                        <div className="py-7 text-center text-xs text-slate-400">
                          일정 조율이 필요한 학생이 없습니다.
                        </div>
                      ) : (
                        groupedRetests.needsSchedule.map((entry) =>
                          renderRetestRow(entry, "needs-schedule")
                        )
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* 4. Bucket 2: 미완료 (일정 확정 · 당일/기한경과/예정순 정렬) */}
                {showPending && (
                  <Card className="bg-white border-orange-200 rounded-2xl overflow-hidden">
                    <div className="px-4 sm:px-5 py-3 bg-orange-50/80 border-b border-orange-200 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-orange-700" />
                        <h3 className="text-[13px] font-black text-orange-950">
                          미완료 ({groupedRetests.pending.length}명)
                        </h3>
                      </div>
                      <span className="text-[11px] font-semibold text-orange-800">
                        일정 확정 · 당일 예정 → 기한 경과 → 다가오는 일정 순
                      </span>
                    </div>
                    <CardContent className="p-0 divide-y divide-slate-100">
                      {groupedRetests.pending.length === 0 ? (
                        <div className="py-7 text-center text-xs text-slate-400">
                          일정이 잡힌 미완료 재시험 학생이 없습니다.
                        </div>
                      ) : (
                        groupedRetests.pending.map((entry) =>
                          renderRetestRow(entry, "pending")
                        )
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* 5. Bucket 3: 완료 */}
                {showCompleted && (
                  <Card className="bg-white border-slate-200 rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowCompletedBucket((v) => !v)}
                      className="w-full px-4 sm:px-5 py-3 bg-emerald-50/70 border-b border-emerald-200 flex items-center justify-between gap-2 cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <h3 className="text-[13px] font-black text-emerald-950">
                          완료 ({groupedRetests.completed.length}명)
                        </h3>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800">
                        {showCompletedBucket ? "접기" : "펼치기"}
                        {showCompletedBucket ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </button>
                    {showCompletedBucket && (
                      <CardContent className="p-0 divide-y divide-slate-100">
                        {groupedRetests.completed.length === 0 ? (
                          <div className="py-7 text-center text-xs text-slate-400">
                            완료된 단어 재시험 기록이 없습니다.
                          </div>
                        ) : (
                          groupedRetests.completed.map((entry) =>
                            renderRetestRow(entry, "completed")
                          )
                        )}
                      </CardContent>
                    )}
                  </Card>
                )}
              </div>
            );
          })()
        ) : (
          /* ===== TAB 3: AUTO-SYNCED PARENT FEEDBACK (12/21~ BASELINE + OMR AVG + WRONG TYPES + TREND + SMS COMPOSER) ===== */
          (() => {
            const feedbackBundles = filteredStudents.map((stu) => ({
              stu,
              ...buildStudentFeedbackBundle(stu),
            }));
            const readyBundles = feedbackBundles.filter((b) => Boolean(b.fb.latest && b.fb.fullKakaoText));
            const sentCount = readyBundles.filter((b) => b.fb.latest?.feedback_sent).length;
            const unsentBundles = readyBundles.filter((b) => !b.fb.latest?.feedback_sent);

            return (
          <div className="space-y-4">
            <div className="bg-[#FAFAFB] border border-[#E4E4E7] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#3F3F46]">
              <div className="flex flex-wrap items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#111113] shrink-0" />
                <span>
                  <strong>[입시는이쌤 · 김웅기 영어] {formatKoreanShortDate(recordDate) || recordDate} 피드백</strong> · 전송 완료{" "}
                  <strong className="text-[#111113]">
                    {sentCount}/{readyBundles.length}명
                  </strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {unsentBundles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openFeedbackSmsModal(unsentBundles[0].stu)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#166534] hover:bg-[#14532D] text-white text-[11.5px] font-bold rounded-lg cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    미전송 순차 문자 발송 ({unsentBundles.length}명)
                  </button>
                )}
                <a
                  href="/r/demo"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#111113] text-white text-[11.5px] font-bold rounded-lg hover:opacity-85 shrink-0"
                >
                  <ExternalLink className="w-3 h-3" />
                  학부모 화면 샘플
                </a>
              </div>
            </div>

            <div className="grid gap-4">
              {feedbackBundles.map(({ stu, cls, omrInfo, vOffset, reportPath, reportUrl, fb }) => {
                const latestOmr = omrInfo.forTargetDate;
                const scoreDiff =
                  latestOmr && latestOmr.classAvgScore !== null
                    ? Number((latestOmr.score - latestOmr.classAvgScore).toFixed(1))
                    : null;
                const rec = fb.latest;
                const isEditingFb = Boolean(rec && editingFeedbackId === rec.id);
                const fbDraft = rec ? feedbackDrafts[rec.id] : undefined;
                const vocabSkipped = isVocabNotTaken(rec);
                const showRetestDatePicker = Boolean(
                  rec &&
                    !vocabSkipped &&
                    !rec.retest_completed &&
                    ((rec.attendance !== "absent" && rec.vocab_score < 90) ||
                      (rec.attendance === "absent" && rec.retest_required))
                );
                const showMakeupDatePicker = Boolean(
                  rec &&
                    !rec.weekend_completed &&
                    (rec.clinic_grade === "incomplete" ||
                      rec.clinic_grade === "C" ||
                      Boolean(rec.makeup_date))
                );
                const currentFollowupPlan = rec
                  ? detectClinicFollowup(rec.memo, rec.makeup_date)
                  : "";

                return (
                  <Card key={stu.id} className="bg-white border-slate-200 rounded-2xl">
                    <CardContent className="p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                            {cls}
                          </span>
                          <span className="text-sm font-black text-slate-900">
                            {stu.name} · {formatKoreanShortDate(rec?.record_date || recordDate) || recordDate} 클리닉 피드백
                          </span>
                          {rec && (
                            <button
                              type="button"
                              disabled={savingId === `sent-${rec.id}`}
                              onClick={() => toggleFeedbackSent(rec, stu.name, !rec.feedback_sent)}
                              title="클릭해 전송 완료 상태 전환"
                              className={`px-2 py-0.5 rounded text-[10.5px] font-bold border transition-colors cursor-pointer ${
                                rec.feedback_sent
                                  ? "bg-[#EDF5F1] text-[#166534] border-[#BBF7D0]"
                                  : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                              }`}
                            >
                              {rec.feedback_sent ? "전송 완료 ✓" : "미전송"}
                            </button>
                          )}
                          {stu.parent_phone && (
                            <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                              {formatKoreanPhone(stu.parent_phone)}
                            </span>
                          )}
                          {fb.isCustomEdited && (
                            <span className="px-2 py-0.5 rounded bg-[#111113] text-white text-[10.5px] font-bold">
                              직접 수정됨
                            </span>
                          )}
                          {fb.trendTags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded bg-[#EDF5F1] text-[#166534] text-[10.5px] font-bold"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {rec && !isEditingFb && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingFeedbackId(rec.id);
                                setFeedbackDrafts((prev) => ({
                                  ...prev,
                                  [rec.id]: {
                                    attitude: fb.attitude,
                                    diagnosis: fb.diagnosis,
                                    prescription: fb.prescription,
                                  },
                                }));
                              }}
                              className="h-8 text-[11.5px] gap-1 border-slate-900 text-slate-900 font-bold hover:bg-slate-900 hover:text-white"
                            >
                              <Pencil className="w-3 h-3" />
                              직접 수정
                            </Button>
                          )}
                          {!fb.isCustomEdited && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={!rec}
                              onClick={() =>
                                setVariantOffsets((prev) => ({
                                  ...prev,
                                  [stu.id]: ((prev[stu.id] || 0) + 1) % 3,
                                }))
                              }
                              className="h-8 text-[11.5px] gap-1 border-slate-200"
                            >
                              <RefreshCw className="w-3 h-3" />
                              표현 바꾸기 ({(vOffset % 3) + 1}/3)
                            </Button>
                          )}
                          <a
                            href={reportPath}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-slate-200 bg-white text-[11.5px] font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-900"
                          >
                            <ExternalLink className="w-3 h-3" />
                            학부모 화면
                          </a>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              await navigator.clipboard.writeText(reportUrl);
                              toast.success(`${stu.name} 비로그인 학부모 리포트 링크 복사 완료!`);
                            }}
                            className="h-8 text-[11.5px] gap-1 border-slate-200"
                          >
                            <Link2 className="w-3 h-3" />
                            링크 복사
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!fb.fullKakaoText}
                            onClick={async () => {
                              await navigator.clipboard.writeText(fb.fullKakaoText);
                              toast.success(`${stu.name} 카톡 클리닉 피드백 복사 완료!`);
                            }}
                            className="h-8 text-[11.5px] gap-1 border-slate-200"
                          >
                            <Copy className="w-3.5 h-3.5" /> 복사
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={!rec || !fb.fullKakaoText}
                            onClick={() => openFeedbackSmsModal(stu)}
                            className="h-8 bg-[#111113] hover:bg-[#27272A] text-white text-xs font-bold gap-1.5 rounded-lg"
                          >
                            <MessageSquare className="w-3.5 h-3.5" /> 문자 자동 작성
                          </Button>
                        </div>
                      </div>

                      {/* Retest & Clinic Followup Schedule Bar (auto-injects into feedback wording) */}
                      {rec && (showRetestDatePicker || showMakeupDatePicker) && (
                        <div className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 bg-amber-50/70 border border-amber-200 rounded-xl text-xs">
                          <span className="text-[11px] font-black text-amber-900">
                            재시험 · 클리닉 보완 방식 (문구 자동 반영)
                          </span>
                          {showRetestDatePicker && (
                            rec.retest_score !== null && rec.retest_score !== undefined && rec.retest_score < 90 ? (
                              <label className="inline-flex items-center gap-1.5 font-bold text-rose-800">
                                <Calendar className="w-3.5 h-3.5 text-rose-600" />
                                <span>재시험({rec.retest_score}점 미통과) → 재재시 일자:</span>
                                <input
                                  type="date"
                                  value={rec.retest2_date || ""}
                                  disabled={savingId === `${rec.id}-retest2_date`}
                                  onChange={(e) =>
                                    saveScheduleDate(rec, stu.name, "retest2_date", e.target.value)
                                  }
                                  className="px-2 py-0.5 bg-white border border-rose-300 rounded text-xs font-bold text-slate-900"
                                />
                                {rec.retest2_date && (
                                  <span className="text-[11px] text-rose-700">
                                    ({formatKoreanShortDate(rec.retest2_date)})
                                  </span>
                                )}
                              </label>
                            ) : (
                              <label className="inline-flex items-center gap-1.5 font-bold text-orange-800">
                                <Calendar className="w-3.5 h-3.5 text-orange-600" />
                                <span>단어 재시험 일자:</span>
                                <input
                                  type="date"
                                  value={rec.retest_date || ""}
                                  disabled={savingId === `${rec.id}-retest_date`}
                                  onChange={(e) =>
                                    saveScheduleDate(rec, stu.name, "retest_date", e.target.value)
                                  }
                                  className="px-2 py-0.5 bg-white border border-orange-300 rounded text-xs font-bold text-slate-900"
                                />
                                {rec.retest_date && (
                                  <span className="text-[11px] text-orange-700">
                                    ({formatKoreanShortDate(rec.retest_date)})
                                  </span>
                                )}
                              </label>
                            )
                          )}
                          {showMakeupDatePicker && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {CLINIC_FOLLOWUP_OPTIONS.map((opt) => {
                                const selected = currentFollowupPlan === opt.key;
                                return (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    disabled={savingId === `${rec.id}-followup`}
                                    onClick={() => saveFollowupPlan(rec, stu.name, opt.key)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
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
                              {(currentFollowupPlan === "custom_date" || Boolean(rec.makeup_date)) && (
                                <label className="inline-flex items-center gap-1.5 font-bold text-amber-900 ml-1">
                                  <Calendar className="w-3.5 h-3.5 text-amber-700" />
                                  <input
                                    type="date"
                                    value={rec.makeup_date || ""}
                                    disabled={savingId === `${rec.id}-makeup_date`}
                                    onChange={(e) =>
                                      saveScheduleDate(rec, stu.name, "makeup_date", e.target.value)
                                    }
                                    className="px-2 py-0.5 bg-white border border-amber-300 rounded text-xs font-bold text-slate-900"
                                  />
                                  {rec.makeup_date && (
                                    <span className="text-[11px] text-amber-800">
                                      ({formatKoreanShortDate(rec.makeup_date)})
                                    </span>
                                  )}
                                </label>
                              )}
                            </div>
                          )}
                          {fb.isCustomEdited && (
                            <span className="text-[11px] text-amber-700">
                              ※ 직접 수정 상태에서는 &apos;자동 문구 복원&apos; 시 변경된 내용이 문구에 다시 반영됩니다.
                            </span>
                          )}
                        </div>
                      )}

                      {/* OMR Mini-Mock Summary Strip: Score vs Class Avg + Wrong Types + Multi-Round Trend */}
                      {latestOmr && (
                        <div className="border border-[#E4E4E7] bg-[#FAFAFB] rounded-xl p-3.5 space-y-2.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 bg-[#111113] text-white text-[11px] font-black">
                                {latestOmr.shortTitle}
                              </span>
                              <span className="text-[14px] font-black text-[#111113]">
                                {latestOmr.score} / {latestOmr.maxScore}점
                              </span>
                              <span className="text-[11.5px] text-[#52525B] font-semibold">
                                ({latestOmr.correctCount}/{latestOmr.totalQuestions}문항 · {latestOmr.percentage}%)
                              </span>
                              {latestOmr.classRank !== null && latestOmr.classCount > 0 && (
                                <span className="px-2 py-0.5 bg-[#111113] text-white text-[11px] font-black">
                                  반 {latestOmr.classRank}등 / {latestOmr.classCount}명
                                </span>
                              )}
                              {latestOmr.classAvgScore !== null && (
                                <span className="px-2 py-0.5 bg-white border border-[#E4E4E7] text-[11px] font-bold text-[#3F3F46]">
                                  반 평균 {latestOmr.classAvgScore}/{latestOmr.maxScore}점
                                  {scoreDiff !== null && scoreDiff !== 0 && (
                                    <span
                                      className={`ml-1 ${
                                        scoreDiff > 0 ? "text-[#166534]" : "text-[#DC2626]"
                                      }`}
                                    >
                                      ({scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff})
                                    </span>
                                  )}
                                </span>
                              )}
                            </div>

                            {omrInfo.trend.length > 0 && (
                              <div className="flex items-center gap-1.5 text-[11px] text-[#52525B]">
                                <span className="font-bold text-[#71717A]">성적 추이:</span>
                                {omrInfo.trend.map((pt, idx) => (
                                  <span key={pt.id} className="inline-flex items-center gap-1">
                                    {idx > 0 && <span className="text-[#A1A1AA]">→</span>}
                                    <span className="px-1.5 py-0.5 bg-white border border-[#E4E4E7] font-bold text-[#111113]">
                                      {pt.shortTitle.replace("미니모고 ", "")} {pt.score}/{pt.maxScore}
                                      {pt.classRank !== null ? ` (${pt.classRank}등)` : ""}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-[#52525B] mr-0.5">
                              틀린 유형:
                            </span>
                            {latestOmr.wrongTypeCounts.length === 0 ? (
                              <span className="text-[11px] font-bold text-[#166534]">전 문항 정답</span>
                            ) : (
                              latestOmr.wrongTypeCounts.map((wt) => (
                                <span
                                  key={wt.type}
                                  className="px-2 py-0.5 bg-[#FCF2F1] border border-[#FECACA] text-[#B91C1C] text-[11px] font-bold"
                                >
                                  {wt.type} {wt.count}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      )}

                      {isEditingFb && rec && fbDraft ? (
                        <div className="space-y-3 border-2 border-[#111113] rounded-xl p-4 bg-white">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-black text-[#111113]">
                              학부모 피드백 직접 수정 (저장 시 카톡 문구·학부모 모바일 리포트 동시 반영)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingId === `fb-${rec.id}`}
                                onClick={() => saveCustomFeedback(rec, stu.name, null)}
                                className="px-2.5 py-1 text-[11px] font-bold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                자동 문구 복원
                              </button>
                              <button
                                type="button"
                                disabled={savingId === `fb-${rec.id}`}
                                onClick={() => saveCustomFeedback(rec, stu.name, fbDraft)}
                                className="inline-flex items-center gap-1 px-3 py-1 text-[11.5px] font-bold bg-[#111113] text-white rounded-lg hover:bg-[#27272A] cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                {savingId === `fb-${rec.id}` ? "저장 중..." : "피드백 저장"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingFeedbackId(null)}
                                className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 cursor-pointer"
                              >
                                취소
                              </button>
                            </div>
                          </div>

                          <div className="grid sm:grid-cols-3 gap-3 text-xs">
                            <div className="space-y-1">
                              <label className="font-bold text-slate-900 block">
                                1. 출결 &amp; 학습 태도
                              </label>
                              <textarea
                                rows={5}
                                value={fbDraft.attitude}
                                onChange={(e) =>
                                  setFeedbackDrafts((prev) => ({
                                    ...prev,
                                    [rec.id]: { ...fbDraft, attitude: e.target.value },
                                  }))
                                }
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs text-slate-800 leading-relaxed focus:outline-none focus:border-[#111113] resize-y"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="font-bold text-slate-900 block">
                                2. 단어 · 클리닉 진단
                              </label>
                              <textarea
                                rows={5}
                                value={fbDraft.diagnosis}
                                onChange={(e) =>
                                  setFeedbackDrafts((prev) => ({
                                    ...prev,
                                    [rec.id]: { ...fbDraft, diagnosis: e.target.value },
                                  }))
                                }
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs text-slate-800 leading-relaxed focus:outline-none focus:border-[#111113] resize-y"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="font-bold text-slate-900 block">
                                3. 다음 주 처방 &amp; 가정 협조
                              </label>
                              <textarea
                                rows={5}
                                value={fbDraft.prescription}
                                onChange={(e) =>
                                  setFeedbackDrafts((prev) => ({
                                    ...prev,
                                    [rec.id]: { ...fbDraft, prescription: e.target.value },
                                  }))
                                }
                                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs text-slate-800 leading-relaxed focus:outline-none focus:border-[#111113] resize-y"
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="grid sm:grid-cols-3 gap-3 text-xs">
                          <div className="bg-slate-50 rounded-xl p-3 space-y-1">
                            <div className="font-bold text-slate-900">1. 출결 &amp; 학습 태도</div>
                            <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{fb.attitude}</p>
                          </div>
                          <div className="bg-slate-50 rounded-xl p-3 space-y-1">
                            <div className="font-bold text-slate-900">2. 단어 · 클리닉 진단</div>
                            <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{fb.diagnosis}</p>
                          </div>
                        <div className="bg-slate-50 rounded-xl p-3 space-y-1">
                          <div className="font-bold text-slate-900">3. 다음 회차 처방</div>
                          <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{fb.prescription}</p>
                        </div>
                      </div>
                    )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
            );
          })()
        )}
      </main>

      {/* Auto SMS Composer Modal */}
      {smsModal && (() => {
        const modalStu = students.find((s) => s.id === smsModal.studentId);
        if (!modalStu) return null;
        const bytes = getSmsByteLength(smsModal.body);
        const msgType = bytes > 90 ? "LMS 장문" : "SMS 단문";
        const modalRec = records.find((r) => r.id === smsModal.rec.id) || smsModal.rec;
        const remainingUnsent = filteredStudents.filter((s) => {
          const b = buildStudentFeedbackBundle(s);
          return Boolean(b.fb.latest && !b.fb.latest.feedback_sent && s.id !== modalStu.id);
        }).length;

        return (
          <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
              <div className="bg-[#111113] text-white px-5 py-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold text-white/65 tracking-wider uppercase">
                    AUTO SMS COMPOSER · 김웅기 영어
                  </p>
                  <h3 className="text-[16px] font-black mt-0.5 flex items-center gap-2">
                    <span>
                      {modalStu.name} 학부모님 문자 자동 작성
                    </span>
                    {modalRec.feedback_sent && (
                      <span className="px-2 py-0.5 bg-[#166534] text-white text-[10.5px] font-bold rounded">
                        전송 완료 ✓
                      </span>
                    )}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSmsModal(null)}
                  className="p-1.5 text-white/70 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">
                      학부모님 휴대폰 번호 (수정 시 학생 DB에도 자동 저장)
                    </label>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {normalizeClassName(modalStu.class_name)} · {formatKoreanShortDate(modalRec.record_date)}
                    </span>
                  </div>
                  <input
                    type="tel"
                    value={smsModal.phone}
                    onChange={(e) =>
                      setSmsModal((prev) => (prev ? { ...prev, phone: e.target.value } : null))
                    }
                    placeholder="010-0000-0000"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 tabular-nums focus:outline-none focus:border-[#111113]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-slate-700">
                      발송 문자 본문 (전송 전 바로 수정 가능)
                    </label>
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      {msgType} · {bytes.toLocaleString()} bytes
                    </span>
                  </div>
                  <textarea
                    rows={13}
                    value={smsModal.body}
                    onChange={(e) =>
                      setSmsModal((prev) => (prev ? { ...prev, body: e.target.value } : null))
                    }
                    className="w-full px-3.5 py-3 border border-slate-300 rounded-xl text-[12.5px] text-slate-900 leading-relaxed focus:outline-none focus:border-[#111113] resize-y"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={smsSending}
                      onClick={handleLaunchFeedbackSms}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#111113] hover:bg-[#27272A] disabled:opacity-50 text-white text-xs font-black rounded-xl cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {smsSending ? "여는 중..." : "메시지 앱으로 문자 작성 열기"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyFromSmsModal(true)}
                      className="inline-flex items-center gap-1 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      복사 + 전송 완료
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={jumpToNextUnsentFromModal}
                    className="inline-flex items-center gap-1 px-3.5 py-2.5 bg-[#EDF5F1] hover:bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0] text-xs font-black rounded-xl cursor-pointer"
                  >
                    {remainingUnsent > 0 ? (
                      <>
                        다음 미전송 ({remainingUnsent}명)
                        <ChevronRight className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>완료 · 닫기</>
                    )}
                  </button>
                </div>

                <p className="text-[11px] text-slate-500">
                  * Mac/아이폰에서는 <strong>메시지 앱</strong>에 수신번호와 전체 본문이 자동 입력된 상태로 열립니다. 전송 버튼만 누르고 <strong>다음 미전송</strong>을 누르면 반 전체를 빠르게 발송할 수 있습니다.
                </p>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
