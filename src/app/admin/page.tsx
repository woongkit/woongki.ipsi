"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ClipboardCheck,
  FileText,
  ListChecks,
  MessageSquare,
  Plus,
  Printer,
  QrCode,
  Save,
  Send,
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
  ATTENDANCE_META,
  AttendanceStatus,
  CLINIC_GRADE_META,
  ClinicGrade,
  DailyRecord,
  formatKoreanShortDate,
  HOMEWORK_META,
  HomeworkStatus,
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
  completed_at: string | null;
  completed_by: string;
}

interface RowDraft {
  attendance: AttendanceStatus | null;
  vocab_score: number;
  homework_status: HomeworkStatus;
  clinic_grade: ClinicGrade;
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
  "과제 미지참/미완료 — 금·토 의무 클리닉에서 마무리 후 귀가 예정",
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

export default function AdminTodayBoardPage() {
  const [recordDate, setRecordDate] = useState(() => getLocalTodayIso());
  const weekLabel = useMemo(() => getWeekLabelForDate(recordDate), [recordDate]);
  const dayInfo = useMemo(() => getClassesForDate(recordDate), [recordDate]);

  const [selectedClass, setSelectedClass] = useState<string>("today");
  const [students, setStudents] = useState<WkStudentRow[]>([]);
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [loading, setLoading] = useState(true);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [isAssistant, setIsAssistant] = useState(false);

  // TA Tasks collapsible strip
  const [tasksOpen, setTasksOpen] = useState(true);
  const [todayTasks, setTodayTasks] = useState<TaTaskItem[]>([]);
  const [quickTaskText, setQuickTaskText] = useState("");
  const [addingTask, setAddingTask] = useState(false);

  // Quick memo presets
  const [openPreset, setOpenPreset] = useState<{
    studentId: string;
    category: PresetCategory;
  } | null>(null);
  const [customPresets, setCustomPresets] = useState<{ homework: string[]; clinic: string[] }>({
    homework: [],
    clinic: [],
  });

  useEffect(() => {
    if (typeof document !== "undefined") {
      setIsAssistant(document.cookie.includes("admin_role_ui=assistant"));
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
      // ignore
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function load() {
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
    load();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadTasks() {
      try {
        const res = await fetch(`/api/admin/ta-tasks?date=${recordDate}`, {
          cache: "no-store",
        });
        if (!mounted || !res.ok) return;
        const j = await res.json();
        setTodayTasks((j.tasks as TaTaskItem[]) || []);
      } catch {
        // ignore
      }
    }
    loadTasks();
    setDrafts({});
    return () => {
      mounted = false;
    };
  }, [recordDate]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const cls = normalizeClassName(s.class_name);
      if (selectedClass === "today") {
        return dayInfo.classIds.length === 0 ? true : dayInfo.classIds.includes(cls);
      }
      if (selectedClass === "all") return true;
      return cls === selectedClass;
    });
  }, [students, selectedClass, dayInfo]);

  const recordByStudentId = useMemo(() => {
    const map = new Map<string, DailyRecord>();
    for (const r of records) {
      if (r.record_date === recordDate) {
        map.set(r.student_id, r);
      }
    }
    return map;
  }, [records, recordDate]);

  function getRowDraft(studentId: string): RowDraft {
    if (drafts[studentId]) return drafts[studentId];
    const rec = recordByStudentId.get(studentId);
    if (rec) {
      return {
        attendance: rec.attendance,
        vocab_score: rec.vocab_score,
        homework_status: rec.homework_status,
        clinic_grade: rec.clinic_grade,
        retest_date: rec.retest_date || "",
        makeup_date: rec.makeup_date || "",
        memo: rec.memo || "",
      };
    }
    return {
      attendance: null,
      vocab_score: 95,
      homework_status: "done",
      clinic_grade: "A",
      retest_date: "",
      makeup_date: "",
      memo: "",
    };
  }

  function patchRow(studentId: string, patch: Partial<RowDraft>) {
    const prev = getRowDraft(studentId);
    const next: RowDraft = { ...prev, ...patch };
    if (next.attendance === null && patch.attendance === undefined) {
      next.attendance = "present";
    }
    setDrafts((d) => ({ ...d, [studentId]: next }));
  }

  const dirtyStudentIds = useMemo(() => {
    return Object.keys(drafts).filter((id) =>
      filteredStudents.some((s) => s.id === id)
    );
  }, [drafts, filteredStudents]);

  async function handleAttendanceClick(stu: WkStudentRow, status: AttendanceStatus) {
    const current = getRowDraft(stu.id);
    const saved = recordByStudentId.get(stu.id);

    // Clicking already-active attendance toggles/clears it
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
          toast(`${stu.name} 출결 체크를 해제했습니다.`);
        } finally {
          setSavingId(null);
        }
        return;
      }
      // If it was just a draft change, revert attendance to null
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

  async function handleSaveSingle(stu: WkStudentRow) {
    const d = getRowDraft(stu.id);
    if (!d.attendance) {
      toast.error("출결 상태를 먼저 선택해 주세요.");
      return;
    }
    const score = Math.max(0, Math.min(100, Number(d.vocab_score) || 0));
    setSavingId(stu.id);
    try {
      const res = await fetch("/api/admin/daily-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: stu.id,
          class_name: normalizeClassName(stu.class_name),
          record_date: recordDate,
          week_label: weekLabel,
          attendance: d.attendance,
          vocab_score: score,
          homework_status: d.homework_status,
          clinic_grade: d.clinic_grade,
          retest_required: d.attendance !== "absent" && score < 90,
          retest_date: d.retest_date || null,
          makeup_date: d.makeup_date || null,
          memo: d.memo,
        }),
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
      toast.success(`${stu.name} 저장 완료`);
    } finally {
      setSavingId(null);
    }
  }

  async function handleBulkSave() {
    const targets = filteredStudents.filter((s) => drafts[s.id]);
    if (targets.length === 0) return;

    const toDelete = targets.filter((s) => drafts[s.id].attendance === null);
    const toUpsert = targets.filter((s) => drafts[s.id].attendance !== null);

    setBulkSaving(true);
    try {
      if (toUpsert.length > 0) {
        const items = toUpsert.map((stu) => {
          const d = drafts[stu.id];
          const score = Math.max(0, Math.min(100, Number(d.vocab_score) || 0));
          return {
            student_id: stu.id,
            class_name: normalizeClassName(stu.class_name),
            record_date: recordDate,
            week_label: weekLabel,
            attendance: d.attendance!,
            vocab_score: score,
            homework_status: d.homework_status,
            clinic_grade: d.clinic_grade,
            retest_required: d.attendance !== "absent" && score < 90,
            retest_date: d.retest_date || null,
            makeup_date: d.makeup_date || null,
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
      toast.success(`${targets.length}명 기록을 한 번에 저장했습니다.`);
    } finally {
      setBulkSaving(false);
    }
  }

  async function handleMarkAllPresent() {
    const unchecked = filteredStudents.filter((s) => !getRowDraft(s.id).attendance);
    if (unchecked.length === 0) {
      toast("이미 현재 목록의 모든 학생이 출결 체크되어 있습니다.");
      return;
    }
    setBulkSaving(true);
    try {
      const items = unchecked.map((stu) => {
        const d = getRowDraft(stu.id);
        return {
          student_id: stu.id,
          class_name: normalizeClassName(stu.class_name),
          record_date: recordDate,
          week_label: weekLabel,
          attendance: "present" as AttendanceStatus,
          vocab_score: d.vocab_score,
          homework_status: d.homework_status,
          clinic_grade: d.clinic_grade,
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
        toast.error(json.error || "일괄 출석 실패");
        return;
      }
      const savedRows = (json.records as DailyRecord[]) || [];
      setRecords((prev) => {
        const map = new Map<string, DailyRecord>();
        for (const r of prev) map.set(`${r.student_id}::${r.record_date}`, r);
        for (const r of savedRows) map.set(`${r.student_id}::${r.record_date}`, r);
        return Array.from(map.values());
      });
      toast.success(`미체크 ${unchecked.length}명 일괄 출석 완료`);
    } finally {
      setBulkSaving(false);
    }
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

  // Summary metrics for current filtered students
  const summary = useMemo(() => {
    let checked = 0;
    let retest = 0;
    let needsCare = 0;
    let feedbackSent = 0;
    for (const s of filteredStudents) {
      const rec = recordByStudentId.get(s.id);
      if (rec) {
        checked += 1;
        if (rec.retest_required && !rec.retest_completed) retest += 1;
        if (
          rec.homework_status === "partial" ||
          rec.homework_status === "missing" ||
          rec.clinic_grade === "C" ||
          rec.clinic_grade === "incomplete" ||
          rec.attendance === "absent"
        ) {
          needsCare += 1;
        }
        if (rec.feedback_sent) feedbackSent += 1;
      }
    }
    return {
      total: filteredStudents.length,
      checked,
      retest,
      needsCare,
      feedbackSent,
    };
  }, [filteredStudents, recordByStudentId]);

  const doneTaskCount = todayTasks.filter((t) => t.is_done).length;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* ── Top Date & Class Selector + Quick Action Bar ── */}
      <section className="bg-white border border-[#E4E4E7] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[19px] sm:text-[21px] font-black text-[#111113] tracking-tight">
                {formatKoreanShortDate(recordDate)} 오늘의 수업 통합 보드
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-[#111113] text-white text-[11px] font-bold">
                {dayInfo.classIds.length > 0
                  ? `${dayInfo.dayLabel}요일 수업: ${dayInfo.classIds.join(" · ")}`
                  : `${dayInfo.dayLabel}요일 정규 수업 없음`}
              </span>
            </div>
            <p className="text-[12.5px] text-[#71717A] mt-1">
              출결 · 단어 점수 · 이전 수업 과제 · 클리닉 등급 · 메모를 한 화면에서 입력하고 한 번에 저장하세요.
            </p>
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E4E4E7] hover:border-[#111113] bg-white text-[12px] font-bold text-[#111113] transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              단어시험 출력
            </Link>
            <Link
              href="/admin/vocab-check"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E4E4E7] hover:border-[#111113] bg-white text-[12px] font-bold text-[#111113] transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              단어 QR 집계
            </Link>
            <Link
              href="/admin/omr"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E4E4E7] hover:border-[#111113] bg-white text-[12px] font-bold text-[#111113] transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              실시간 OMR
            </Link>
            <Link
              href="/admin/clinic?tab=feedback"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111113] hover:bg-[#27272A] text-white text-[12px] font-bold transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              학부모 피드백 발송 ({summary.feedbackSent}/{summary.total})
            </Link>
          </div>
        </div>

        {/* Class Filter Pills + Summary Chips */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F1F1F4]">
          <div className="flex flex-wrap items-center gap-1.5">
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

          <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-[#F4F4F5] text-[#111113]">
              출결 {summary.checked}/{summary.total}명
            </span>
            <Link
              href="/admin/clinic?tab=retest"
              className={`px-2.5 py-1 rounded-lg ${
                summary.retest > 0
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "bg-[#F4F4F5] text-[#71717A]"
              }`}
            >
              단어 재시 {summary.retest}명
            </Link>
            <span
              className={`px-2.5 py-1 rounded-lg ${
                summary.needsCare > 0
                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                  : "bg-[#F4F4F5] text-[#71717A]"
              }`}
            >
              미흡·보충 {summary.needsCare}명
            </span>
          </div>
        </div>
      </section>

      {/* ── Collapsible Today TA Tasks Strip ── */}
      <section className="bg-white border border-[#E4E4E7] rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 bg-[#FAFAFB] border-b border-[#F1F1F4]">
          <button
            type="button"
            onClick={() => setTasksOpen((o) => !o)}
            className="flex items-center gap-2 text-[13px] font-black text-[#111113] cursor-pointer"
          >
            <ListChecks className="w-4 h-4" />
            <span>오늘의 조교 업무 체크리스트</span>
            <span className="px-2 py-0.5 rounded-full bg-[#111113] text-white text-[10.5px] font-bold">
              {doneTaskCount}/{todayTasks.length} 완료
            </span>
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
            전체 관리 →
          </Link>
        </div>

        {tasksOpen && (
          <div className="p-4 sm:px-5 space-y-3">
            {todayTasks.length === 0 ? (
              <p className="text-[12.5px] text-[#71717A]">
                {formatKoreanShortDate(recordDate)}에 등록된 조교 업무가 아직 없습니다.
              </p>
            ) : (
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
                          ? "bg-amber-50/70 border-amber-200 text-[#111113] hover:bg-amber-50"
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
                        <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-[#F4F4F5] text-[#52525B] no-underline">
                          {task.class_name}
                        </span>
                        {task.priority === "high" && !task.is_done && (
                          <span className="text-[10px] font-black text-amber-800">긴급</span>
                        )}
                        <span className="text-[12.5px] font-bold truncate">
                          {task.title}
                        </span>
                      </div>
                      {task.note && (
                        <p className="text-[11px] text-[#71717A] mt-0.5 truncate no-underline">
                          {task.note}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {!isAssistant && (
              <form onSubmit={handleQuickAddTask} className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={quickTaskText}
                  onChange={(e) => setQuickTaskText(e.target.value)}
                  placeholder="오늘 조교 업무 빠른 추가 (예: 심학2 마더텅 2회 OMR 수거 및 미응시자 확인)"
                  className="flex-1 px-3 py-2 rounded-xl border border-[#E4E4E7] text-[12.5px] bg-[#FAFAFB] focus:bg-white focus:border-[#111113] outline-none"
                />
                <button
                  type="submit"
                  disabled={addingTask || !quickTaskText.trim()}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#111113] text-white text-[12px] font-bold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  추가
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      {/* ── Main Unified Single-Sheet Class Table ── */}
      <section className="bg-white border border-[#E4E4E7] rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-[#111113]" />
            <h2 className="text-[14.5px] font-black text-[#111113]">
              학생별 출결 · 단어 · 이전 수업 과제 · 클리닉 통합 입력 ({filteredStudents.length}명)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleMarkAllPresent}
              disabled={bulkSaving || filteredStudents.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D4D4D8] hover:border-[#111113] text-[12px] font-bold text-[#111113] bg-white disabled:opacity-40 cursor-pointer transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              미체크 전원 출석
            </button>
            <button
              type="button"
              onClick={handleBulkSave}
              disabled={bulkSaving || dirtyStudentIds.length === 0}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-[12.5px] font-black transition-all cursor-pointer ${
                dirtyStudentIds.length > 0
                  ? "bg-[#111113] hover:bg-[#27272A] text-white shadow-sm"
                  : "bg-[#F4F4F5] text-[#A1A1AA] cursor-not-allowed"
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              {bulkSaving
                ? "저장 중..."
                : dirtyStudentIds.length > 0
                  ? `변경사항 전체 일괄 저장 (${dirtyStudentIds.length}명)`
                  : "저장됨"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-[13px] text-[#71717A]">
            학생 명단과 오늘 수업 기록을 불러오는 중...
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-10 text-center text-[13px] text-[#71717A]">
            선택한 반에 등록된 학생이 없습니다.
          </div>
        ) : (
          <div className="divide-y divide-[#F1F1F4]">
            {filteredStudents.map((stu) => {
              const cls = normalizeClassName(stu.class_name);
              const saved = recordByStudentId.get(stu.id);
              const d = getRowDraft(stu.id);
              const isDirty = Boolean(drafts[stu.id]);
              const isRetestNeeded = d.attendance !== "absent" && Number(d.vocab_score) < 90;
              const isMakeupNeeded =
                d.clinic_grade === "incomplete" ||
                d.clinic_grade === "C" ||
                d.attendance === "absent";
              const isPresetOpenHere = openPreset?.studentId === stu.id;

              return (
                <div
                  key={stu.id}
                  className={`p-4 sm:px-5 transition-colors ${
                    isDirty ? "bg-amber-50/40" : "bg-white hover:bg-[#FAFAFB]/70"
                  }`}
                >
                  <div className="flex flex-col xl:flex-row xl:items-center gap-3">
                    {/* Student identity */}
                    <div className="flex items-center justify-between xl:w-[148px] shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded-md bg-[#F4F4F5] text-[#3F3F46] text-[11px] font-bold shrink-0">
                          {cls}
                        </span>
                        <span className="text-[14px] font-black text-[#111113] truncate">
                          {stu.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isDirty ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black">
                            수정됨
                          </span>
                        ) : saved ? (
                          <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-emerald-700">
                            <Check className="w-3 h-3" /> 저장
                          </span>
                        ) : (
                          <span className="text-[10.5px] font-semibold text-[#A1A1AA]">
                            미체크
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Controls row */}
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                      {/* 1. Attendance 4-pill */}
                      <div className="lg:col-span-3 flex items-center gap-1">
                        {ATTENDANCE_OPTIONS.map((st) => {
                          const meta = ATTENDANCE_META[st];
                          const active = d.attendance === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleAttendanceClick(stu, st)}
                              title={active ? "다시 누르면 체크 해제" : meta.label}
                              className={`flex-1 py-1.5 rounded-lg text-[11.5px] font-bold border transition-all cursor-pointer ${
                                active
                                  ? st === "present"
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : st === "late"
                                      ? "bg-amber-500 text-white border-amber-500"
                                      : st === "early_leave"
                                        ? "bg-sky-600 text-white border-sky-600"
                                        : "bg-rose-600 text-white border-rose-600"
                                  : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
                              }`}
                            >
                              {meta.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* 2. Vocab score */}
                      <div className="lg:col-span-2 flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-[#71717A] shrink-0">단어</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={d.vocab_score}
                          onChange={(e) =>
                            patchRow(stu.id, { vocab_score: Number(e.target.value) })
                          }
                          className={`w-16 px-2 py-1.5 rounded-lg border text-center text-[12.5px] font-black outline-none ${
                            isRetestNeeded
                              ? "border-amber-400 bg-amber-50 text-amber-800"
                              : "border-[#E4E4E7] bg-white text-[#111113] focus:border-[#111113]"
                          }`}
                        />
                        <span className="text-[11px] font-bold text-[#71717A]">점</span>
                        {isRetestNeeded && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black shrink-0">
                            재시
                          </span>
                        )}
                      </div>

                      {/* 3. Previous Homework */}
                      <div className="lg:col-span-3 flex items-center gap-1">
                        <span className="text-[11px] font-bold text-[#71717A] mr-0.5 shrink-0">
                          과제
                        </span>
                        {HOMEWORK_OPTIONS.map((hw) => {
                          const active = d.homework_status === hw;
                          return (
                            <button
                              key={hw}
                              type="button"
                              onClick={() => patchRow(stu.id, { homework_status: hw })}
                              className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                active
                                  ? hw === "done"
                                    ? "bg-[#111113] text-white border-[#111113]"
                                    : hw === "none"
                                      ? "bg-[#52525B] text-white border-[#52525B]"
                                      : "bg-rose-600 text-white border-rose-600"
                                  : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
                              }`}
                            >
                              {HOMEWORK_META[hw].label}
                            </button>
                          );
                        })}
                      </div>

                      {/* 4. Clinic Grade */}
                      <div className="lg:col-span-3 flex items-center gap-1">
                        <span className="text-[11px] font-bold text-[#71717A] mr-0.5 shrink-0">
                          클리닉
                        </span>
                        {CLINIC_OPTIONS.map((gr) => {
                          const active = d.clinic_grade === gr;
                          const short = gr === "incomplete" ? "미완" : gr;
                          return (
                            <button
                              key={gr}
                              type="button"
                              onClick={() => patchRow(stu.id, { clinic_grade: gr })}
                              title={CLINIC_GRADE_META[gr].label}
                              className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                active
                                  ? gr === "A"
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : gr === "B"
                                      ? "bg-[#111113] text-white border-[#111113]"
                                      : "bg-rose-600 text-white border-rose-600"
                                  : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
                              }`}
                            >
                              {short}
                            </button>
                          );
                        })}
                      </div>

                      {/* 5. Single row save button */}
                      <div className="lg:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleSaveSingle(stu)}
                          disabled={savingId === stu.id || !isDirty}
                          className={`px-3 py-1.5 rounded-lg text-[11.5px] font-bold transition-colors cursor-pointer ${
                            isDirty
                              ? "bg-[#111113] text-white hover:bg-[#27272A]"
                              : "bg-[#F4F4F5] text-[#A1A1AA] cursor-not-allowed"
                          }`}
                        >
                          {savingId === stu.id ? "..." : "저장"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Secondary inline row: Memo + Quick Preset Buttons + Retest/Makeup Dates when needed */}
                  <div className="mt-2.5 xl:pl-[160px] flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={d.memo}
                      onChange={(e) => patchRow(stu.id, { memo: e.target.value })}
                      placeholder="현장 메모 (입력 시 학부모 피드백에 자연스럽게 자동 반영)"
                      className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFB] focus:bg-white focus:border-[#111113] text-[12px] outline-none"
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E4E4E7] hover:border-[#111113] bg-white text-[11px] font-bold text-[#3F3F46] cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E4E4E7] hover:border-[#111113] bg-white text-[11px] font-bold text-[#3F3F46] cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      클리닉 문구
                    </button>

                    {isRetestNeeded && (
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900">
                        <span>재시일</span>
                        <input
                          type="date"
                          value={d.retest_date}
                          onChange={(e) =>
                            patchRow(stu.id, { retest_date: e.target.value })
                          }
                          className="bg-transparent outline-none font-bold"
                        />
                      </label>
                    )}

                    {isMakeupNeeded && (
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-800">
                        <span>보충일</span>
                        <input
                          type="date"
                          value={d.makeup_date}
                          onChange={(e) =>
                            patchRow(stu.id, { makeup_date: e.target.value })
                          }
                          className="bg-transparent outline-none font-bold"
                        />
                      </label>
                    )}
                  </div>

                  {/* Preset picker drawer */}
                  {isPresetOpenHere && openPreset && (
                    <div className="mt-2 xl:ml-[160px] p-3 rounded-xl bg-[#FAFAFB] border border-[#E4E4E7] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11.5px] font-black text-[#111113]">
                          {openPreset.category === "homework"
                            ? "자주 쓰는 과제 문구 (클릭하여 추가/해제)"
                            : "자주 쓰는 클리닉 문구 (클릭하여 추가/해제)"}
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
                        {[
                          ...(openPreset.category === "homework"
                            ? DEFAULT_HOMEWORK_PRESETS
                            : DEFAULT_CLINIC_PRESETS),
                          ...customPresets[openPreset.category],
                        ].map((phrase) => {
                          const selected = d.memo.includes(phrase);
                          return (
                            <button
                              key={phrase}
                              type="button"
                              onClick={() => toggleMemoPhrase(stu.id, phrase)}
                              className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium border text-left transition-colors cursor-pointer ${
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
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Sticky Floating Bulk Save Bar when dirty rows exist ── */}
      {dirtyStudentIds.length > 0 && (
        <div className="fixed bottom-16 md:bottom-5 right-4 sm:right-6 z-40">
          <button
            type="button"
            onClick={handleBulkSave}
            disabled={bulkSaving}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#111113] hover:bg-[#27272A] text-white text-[13.5px] font-black shadow-xl border border-white/15 cursor-pointer transition-transform active:scale-95"
          >
            <Save className="w-4 h-4" />
            {bulkSaving
              ? "일괄 저장 중..."
              : `변경사항 ${dirtyStudentIds.length}명 한 번에 저장`}
          </button>
        </div>
      )}

      {/* ── Quick Bottom Shortcuts ── */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link
          href="/admin/clinic?tab=feedback"
          className="flex items-center justify-between p-4 rounded-2xl bg-white border border-[#E4E4E7] hover:border-[#111113] transition-colors"
        >
          <div>
            <p className="text-[13px] font-black text-[#111113]">학부모 피드백 · 순차 문자 발송</p>
            <p className="text-[11.5px] text-[#71717A] mt-0.5">
              오늘 입력한 출결·단어·OMR로 자동 생성 &amp; 원클릭 전송
            </p>
          </div>
          <MessageSquare className="w-5 h-5 text-[#111113] shrink-0" />
        </Link>
        <Link
          href="/admin/publish"
          className="flex items-center justify-between p-4 rounded-2xl bg-white border border-[#E4E4E7] hover:border-[#111113] transition-colors"
        >
          <div>
            <p className="text-[13px] font-black text-[#111113]">수업 배포 통합 작성기</p>
            <p className="text-[11.5px] text-[#71717A] mt-0.5">
              과제 공지 + 해설지 PDF + 복습 영상을 한 번에 게시
            </p>
          </div>
          <Send className="w-5 h-5 text-[#111113] shrink-0" />
        </Link>
        <Link
          href="/admin/onboarding"
          className="flex items-center justify-between p-4 rounded-2xl bg-white border border-[#E4E4E7] hover:border-[#111113] transition-colors"
        >
          <div>
            <p className="text-[13px] font-black text-[#111113]">신규생 3초 등록 · 안내문자</p>
            <p className="text-[11.5px] text-[#71717A] mt-0.5">
              데스크 카톡 붙여넣기 → 학부모·학생 안내문자 즉시 생성
            </p>
          </div>
          <Users className="w-5 h-5 text-[#111113] shrink-0" />
        </Link>
      </section>
    </div>
  );
}
