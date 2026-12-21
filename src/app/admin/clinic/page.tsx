"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowLeft, Calendar, Check, ClipboardCheck, Copy, ExternalLink, Link2, Pencil, Plus, RefreshCw, RotateCcw, Sparkles, X } from "lucide-react";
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
  buildAutoWeeklyFeedback,
  CLINIC_GRADE_META,
  ClinicGrade,
  DailyRecord,
  formatKoreanShortDate,
  HOMEWORK_META,
  HomeworkStatus,
  isVocabNotTaken,
  WkStudentRow,
} from "@/lib/wk-ops";
import {
  buildStudentOmrAnalytics,
  type OmrSubmissionRow,
} from "@/lib/omr-sets";

type SubTab = "clinic" | "retest" | "feedback";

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
  retest_date: string;
  retest_score: string;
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
  "금·토 보충에서 추가 재시험 예정",
];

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

export default function AdminClinicHubPage() {
  const supabase = createClient();
  const [tab, setTab] = useState<SubTab>("clinic");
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
  const [retestOnlyPending, setRetestOnlyPending] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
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
        if (selectedClass === "today") {
          return dayInfo.classIds.length === 0 ? true : dayInfo.classIds.includes(cls);
        }
        return selectedClass === "all" ? true : cls === selectedClass;
      }),
    [students, selectedClass, dayInfo]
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

  // Retest records (< 90 points)
  const retestRecords = useMemo(() => {
    return records
      .filter((r) => r.retest_required || (r.attendance !== "absent" && r.vocab_score < 90))
      .filter((r) => {
        const cls = normalizeClassName(r.class_name);
        if (selectedClass === "today") {
          return dayInfo.classIds.length === 0 ? true : dayInfo.classIds.includes(cls);
        }
        return selectedClass === "all" ? true : cls === selectedClass;
      })
      .filter((r) => (retestOnlyPending ? !r.retest_completed : true))
      .sort((a, b) => Number(a.retest_completed) - Number(b.retest_completed) || b.record_date.localeCompare(a.record_date));
  }, [records, selectedClass, retestOnlyPending, dayInfo]);

  const pendingRetestCount = useMemo(
    () =>
      records.filter(
        (r) =>
          (r.retest_required || (r.attendance !== "absent" && r.vocab_score < 90)) &&
          !r.retest_completed
      ).length,
    [records]
  );

  function getRetestDraft(rec: DailyRecord): RetestDraft {
    if (retestDrafts[rec.id]) return retestDrafts[rec.id];
    return {
      retest_date: rec.retest_date || "",
      retest_score: rec.retest_score !== null && rec.retest_score !== undefined ? String(rec.retest_score) : "",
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
    setRetestDrafts((d) => ({ ...d, [rec.id]: next }));
  }

  async function saveRetest(rec: DailyRecord, studentName: string) {
    const d = getRetestDraft(rec);
    const parsedScore = d.retest_score.trim() === "" ? null : Math.max(0, Math.min(100, Number(d.retest_score)));
    if (d.retest_completed && (parsedScore === null || parsedScore < 90) && !d.retest_reason.trim()) {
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
          retest_required: true,
          retest_date: d.retest_date || null,
          retest_score: parsedScore,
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
    field: "retest_date" | "makeup_date",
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
      const label = field === "retest_date" ? "재시험 일자" : "보충 일자";
      toast.success(
        value
          ? `${studentName} ${label}(${formatKoreanShortDate(value)}) 반영 완료`
          : `${studentName} ${label} 해제 완료`
      );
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="w-5 h-5 text-emerald-600" />
            <div>
              <h1 className="text-lg font-black text-slate-900">단어 · 과제 · 클리닉 &amp; 재시험</h1>
              <p className="text-xs text-slate-500">
                단어 100점(90점 미만 자동 재시) · 클리닉 A/B/C · 학부모 피드백 자동 동기화
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/admin/vocab-check">
              <Button variant="outline" size="sm" className="text-xs border-[#111113] text-[#111113] font-bold">
                단어 오답 QR
              </Button>
            </Link>
            <Link href="/admin/attendance">
              <Button variant="outline" size="sm" className="text-xs">
                ← 출결
              </Button>
            </Link>
            <Link href="/admin">
              <Button variant="outline" size="sm" className="gap-1">
                <ArrowLeft className="w-3.5 h-3.5" /> 홈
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
              { id: "clinic", label: "단어 · 과제 · 클리닉" },
              {
                id: "retest",
                label: `단어 재시험${pendingRetestCount > 0 ? ` (${pendingRetestCount})` : ""}`,
              },
              { id: "feedback", label: "학부모 피드백 (자동 동기화)" },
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
            <input
              type="date"
              value={recordDate}
              onChange={(e) => {
                setRecordDate(e.target.value);
                setWeekLabel(getWeekLabelForDate(e.target.value));
              }}
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs tabular-nums bg-white"
            />
          </div>
        </div>

        {loading ? (
          <Card className="bg-white rounded-2xl">
            <CardContent className="py-12 text-center text-xs text-slate-400">불러오는 중...</CardContent>
          </Card>
        ) : tab === "clinic" ? (
          /* ===== TAB 1: VOCAB (100pt) + HOMEWORK + CLINIC A/B/C ===== */
          <Card className="bg-white border-slate-200 rounded-2xl overflow-hidden">
            <CardContent className="p-0 divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">학생이 없습니다.</div>
              ) : (
                filteredStudents.map((stu) => {
                  const d = getClinicDraft(stu.id);
                  const cls = normalizeClassName(stu.class_name);
                  const pass = d.vocab_score >= 90;
                  const dirty = Boolean(clinicDrafts[stu.id]);

                  return (
                    <div key={stu.id} className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                            {cls}
                          </span>
                          <span className="text-sm font-bold text-slate-900">{stu.name}</span>
                          {!pass && (
                            <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200 text-[10px] font-bold">
                              재시 자동 대상
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <div
                            className={`flex items-center gap-1.5 border rounded-lg px-2.5 py-1 tabular-nums ${
                              pass ? "border-slate-200 bg-white" : "border-orange-400 bg-orange-50"
                            }`}
                          >
                            <span className="text-[11px] text-slate-500 font-semibold">단어</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={d.vocab_score}
                              onChange={(e) =>
                                patchClinic(stu.id, { vocab_score: Number(e.target.value) })
                              }
                              className={`w-11 text-center font-black bg-transparent focus:outline-none ${
                                pass ? "text-slate-900" : "text-orange-600"
                              }`}
                            />
                            <span className="text-[11px] text-slate-400">/ 100</span>
                          </div>

                          <select
                            value={d.homework_status}
                            onChange={(e) =>
                              patchClinic(stu.id, {
                                homework_status: e.target.value as HomeworkStatus,
                              })
                            }
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${HOMEWORK_META[d.homework_status].badgeCls}`}
                          >
                            {(["done", "partial", "missing", "none"] as HomeworkStatus[]).map((hw) => (
                              <option key={hw} value={hw}>
                                과제 · {HOMEWORK_META[hw].label}
                              </option>
                            ))}
                          </select>

                          <select
                            value={d.clinic_grade}
                            onChange={(e) =>
                              patchClinic(stu.id, {
                                clinic_grade: e.target.value as ClinicGrade,
                              })
                            }
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold ${CLINIC_GRADE_META[d.clinic_grade].badgeCls}`}
                          >
                            {(["A", "B", "C", "incomplete"] as ClinicGrade[]).map((g) => (
                              <option key={g} value={g}>
                                클리닉 {CLINIC_GRADE_META[g].shortLabel} ({CLINIC_GRADE_META[g].desc})
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => patchClinic(stu.id, { weekend_summon: !d.weekend_summon })}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                              d.weekend_summon
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-white text-slate-400 border-slate-200"
                            }`}
                          >
                            {d.weekend_summon ? "금·토 보충" : "보충 없음"}
                          </button>

                          <button
                            type="button"
                            disabled={savingId === stu.id}
                            onClick={() => saveClinic(stu)}
                            className={`px-3.5 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                              dirty
                                ? "bg-[#111113] text-white hover:bg-[#333333]"
                                : "bg-slate-100 text-slate-700 hover:bg-[#111113] hover:text-white"
                            }`}
                          >
                            {savingId === stu.id ? "..." : "저장"}
                          </button>
                        </div>
                      </div>

                      {(!pass ||
                        d.retest_date ||
                        d.clinic_grade === "incomplete" ||
                        d.clinic_grade === "C" ||
                        d.weekend_summon ||
                        d.makeup_date) && (
                        <div className="flex flex-wrap items-center gap-2.5 text-xs bg-amber-50/60 border border-amber-200/80 rounded-lg px-3 py-2">
                          {(!pass || d.retest_date) && (
                            <label className="inline-flex items-center gap-1.5 font-semibold text-orange-800">
                              <Calendar className="w-3.5 h-3.5 text-orange-600" />
                              <span>재시험 일자:</span>
                              <input
                                type="date"
                                value={d.retest_date}
                                onChange={(e) => patchClinic(stu.id, { retest_date: e.target.value })}
                                className="px-2 py-0.5 bg-white border border-orange-300 rounded text-xs font-bold text-slate-900"
                              />
                              {d.retest_date && (
                                <span className="text-[11px] font-bold text-orange-700">
                                  ({formatKoreanShortDate(d.retest_date)})
                                </span>
                              )}
                            </label>
                          )}
                          {(d.clinic_grade === "incomplete" ||
                            d.clinic_grade === "C" ||
                            d.weekend_summon ||
                            d.makeup_date) && (
                            <label className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                              <Calendar className="w-3.5 h-3.5 text-amber-700" />
                              <span>보충 일자:</span>
                              <input
                                type="date"
                                value={d.makeup_date}
                                onChange={(e) => patchClinic(stu.id, { makeup_date: e.target.value })}
                                className="px-2 py-0.5 bg-white border border-amber-300 rounded text-xs font-bold text-slate-900"
                              />
                              {d.makeup_date && (
                                <span className="text-[11px] font-bold text-amber-800">
                                  ({formatKoreanShortDate(d.makeup_date)})
                                </span>
                              )}
                            </label>
                          )}
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                          <input
                            type="text"
                            value={d.memo}
                            onChange={(e) => patchClinic(stu.id, { memo: e.target.value })}
                            placeholder="현장 과제·클리닉 메모 (아래 문구 클릭으로 자동 입력 · 학부모 피드백 동기화)"
                            className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#111113] focus:outline-none"
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenPreset((curr) =>
                                  curr?.studentId === stu.id && curr.category === "homework"
                                    ? null
                                    : { studentId: stu.id, category: "homework" }
                                )
                              }
                              className={`px-2.5 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                                openPreset?.studentId === stu.id && openPreset.category === "homework"
                                  ? "bg-[#111113] text-white border-[#111113]"
                                  : "bg-white text-slate-700 border-slate-200 hover:border-[#111113]"
                              }`}
                            >
                              + 과제 문구
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenPreset((curr) =>
                                  curr?.studentId === stu.id && curr.category === "clinic"
                                    ? null
                                    : { studentId: stu.id, category: "clinic" }
                                )
                              }
                              className={`px-2.5 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                                openPreset?.studentId === stu.id && openPreset.category === "clinic"
                                  ? "bg-[#111113] text-white border-[#111113]"
                                  : "bg-white text-slate-700 border-slate-200 hover:border-[#111113]"
                              }`}
                            >
                              + 클리닉 문구
                            </button>
                            {d.memo.trim() && (
                              <button
                                type="button"
                                onClick={() => patchClinic(stu.id, { memo: "" })}
                                title="메모 비우기"
                                className="px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900 border border-slate-200 bg-white cursor-pointer"
                              >
                                비우기
                              </button>
                            )}
                          </div>
                        </div>

                        {openPreset?.studentId === stu.id && (() => {
                          const cat = openPreset.category;
                          const defaults = cat === "homework" ? DEFAULT_HOMEWORK_PRESETS : DEFAULT_CLINIC_PRESETS;
                          const customs = customPresets[cat];
                          const activeParts = d.memo
                            .split(" / ")
                            .map((s) => s.trim())
                            .filter(Boolean);

                          return (
                            <div className="p-3 bg-[#F7F7F8] border border-[#E5E7EB] space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-[#111113]">
                                  {cat === "homework" ? "과제 자주 쓰는 문구" : "클리닉 자주 쓰는 문구"}{" "}
                                  <span className="font-normal text-[#777777]">
                                    (클릭하면 자동 추가 · 다시 클릭하면 해제)
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setOpenPreset(null)}
                                  className="text-[11px] text-[#777777] hover:text-[#111113] cursor-pointer"
                                >
                                  닫기
                                </button>
                              </div>

                              <div className="flex flex-wrap gap-1.5">
                                {defaults.map((phrase) => {
                                  const selected = activeParts.includes(phrase);
                                  return (
                                    <button
                                      key={phrase}
                                      type="button"
                                      onClick={() => toggleMemoPhrase(stu.id, phrase)}
                                      className={`px-2.5 py-1 text-[11.5px] font-medium border text-left transition-colors cursor-pointer ${
                                        selected
                                          ? "bg-[#111113] text-white border-[#111113]"
                                          : "bg-white text-[#222222] border-[#DDDDDD] hover:border-[#111113]"
                                      }`}
                                    >
                                      {selected ? "✓ " : "+ "}
                                      {phrase}
                                    </button>
                                  );
                                })}

                                {customs.map((phrase) => {
                                  const selected = activeParts.includes(phrase);
                                  return (
                                    <span
                                      key={phrase}
                                      className={`inline-flex items-center border text-[11.5px] font-medium transition-colors ${
                                        selected
                                          ? "bg-[#111113] text-white border-[#111113]"
                                          : "bg-white text-[#222222] border-[#111113]/40"
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => toggleMemoPhrase(stu.id, phrase)}
                                        className="px-2.5 py-1 text-left cursor-pointer"
                                      >
                                        {selected ? "✓ " : "+ "}
                                        {phrase}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => removeCustomPreset(cat, phrase)}
                                        title="사용자 문구 삭제"
                                        className={`pr-2 pl-0.5 py-1 cursor-pointer ${
                                          selected ? "text-white/70 hover:text-white" : "text-[#888888] hover:text-[#111113]"
                                        }`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </span>
                                  );
                                })}
                              </div>

                              {/* Custom phrase quick-add */}
                              <div className="flex items-center gap-1.5 pt-1 border-t border-[#E5E7EB]">
                                <input
                                  type="text"
                                  value={newPresetText}
                                  onChange={(e) => setNewPresetText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      addCustomPreset(cat);
                                    }
                                  }}
                                  placeholder={`새 ${cat === "homework" ? "과제" : "클리닉"} 문구 직접 저장...`}
                                  className="flex-1 px-2.5 py-1 text-[11.5px] bg-white border border-[#DDDDDD] focus:border-[#111113] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => addCustomPreset(cat)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#111113] text-white text-[11px] font-bold hover:bg-[#333333] cursor-pointer shrink-0"
                                >
                                  <Plus className="w-3 h-3" />
                                  문구 추가
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        ) : tab === "retest" ? (
          /* ===== TAB 2: VOCAB RETEST (< 90pt auto queue + reason on <90 complete) ===== */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">
                1차 단어 <strong>90점 미만</strong> 회차 자동 표시 · 90점 미만으로 완료 시 사유 입력 필수
              </p>
              <button
                type="button"
                onClick={() => setRetestOnlyPending((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                  retestOnlyPending
                    ? "bg-orange-600 text-white border-orange-600"
                    : "bg-white text-orange-600 border-orange-200"
                }`}
              >
                <RotateCcw className="w-3 h-3 inline mr-1" />
                미완료만 보기 ({pendingRetestCount})
              </button>
            </div>

            <Card className="bg-white border-slate-200 rounded-2xl overflow-hidden">
              <CardContent className="p-0 divide-y divide-slate-100">
                {retestRecords.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    현재 단어 재시험 대상이 없습니다.
                  </div>
                ) : (
                  retestRecords.map((rec) => {
                    const stu = students.find((s) => s.id === rec.student_id);
                    if (!stu) return null;
                    const d = getRetestDraft(rec);
                    const scoreNum = d.retest_score.trim() === "" ? null : Number(d.retest_score);
                    const needsReason = d.retest_completed && (scoreNum === null || scoreNum < 90);
                    return (
                      <div key={rec.id} className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                              {normalizeClassName(rec.class_name)}
                            </span>
                            <span className="text-sm font-bold text-slate-900">{stu.name}</span>
                            <span className="text-xs text-slate-500">
                              {rec.week_label} ({rec.record_date})
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200 text-[11px] font-bold">
                              1차 {rec.vocab_score}점
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <label className="flex items-center gap-1.5 border border-orange-200 rounded-lg px-2.5 py-1 bg-orange-50/50">
                              <span className="text-[11px] font-semibold text-orange-700">재시일</span>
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
                  })
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          /* ===== TAB 3: AUTO-SYNCED PARENT FEEDBACK (12/21~ BASELINE + OMR AVG + WRONG TYPES + TREND) ===== */
          <div className="space-y-4">
            <div className="bg-[#FAFAFB] border border-[#E4E4E7] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#3F3F46]">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#111113] shrink-0" />
                <span>
                  <strong>12/21(월) 정규 회차부터 누적 시작</strong> · 미니모고 점수·반 평균·틀린 유형·회차별 성적 추이가 피드백과 학부모 리포트에 자동 연동됩니다.
                </span>
              </div>
              <a
                href="/r/demo"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#111113] text-white text-[11.5px] font-bold hover:opacity-85 shrink-0"
              >
                <ExternalLink className="w-3 h-3" />
                학부모 비로그인 화면 샘플 보기
              </a>
            </div>

            <div className="grid gap-4">
              {filteredStudents.map((stu) => {
                const cls = normalizeClassName(stu.class_name);
                const stuRecs = records.filter((r) => r.student_id === stu.id);
                const omrInfo = buildStudentOmrAnalytics({
                  studentName: stu.name,
                  className: cls,
                  allSubmissions: omrSubmissions,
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
                  omrSummary: omrInfo.latest,
                });
                const latestOmr = omrInfo.latest;
                const scoreDiff =
                  latestOmr && latestOmr.classAvgScore !== null
                    ? Number((latestOmr.score - latestOmr.classAvgScore).toFixed(1))
                    : null;
                const rec = fb.latest;
                const isEditingFb = Boolean(rec && editingFeedbackId === rec.id);
                const fbDraft = rec ? feedbackDrafts[rec.id] : undefined;
                const vocabSkipped = isVocabNotTaken(rec);
                const showRetestDatePicker = Boolean(
                  rec && !vocabSkipped && rec.attendance !== "absent" && rec.vocab_score < 90 && !rec.retest_completed
                );
                const showMakeupDatePicker = Boolean(
                  rec &&
                    !rec.weekend_completed &&
                    (rec.clinic_grade === "incomplete" ||
                      rec.clinic_grade === "C" ||
                      rec.weekend_summon ||
                      Boolean(rec.makeup_date))
                );

                return (
                  <Card key={stu.id} className="bg-white border-slate-200 rounded-2xl">
                    <CardContent className="p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                            {cls}
                          </span>
                          <span className="text-sm font-black text-slate-900">
                            {stu.name} · {rec?.record_date || recordDate} 클리닉 피드백
                          </span>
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
                            size="sm"
                            disabled={!fb.fullKakaoText}
                            onClick={async () => {
                              await navigator.clipboard.writeText(fb.fullKakaoText);
                              toast.success(`${stu.name} 카톡 클리닉 피드백(리포트 링크 포함) 복사 완료!`);
                            }}
                            className="h-8 bg-slate-900 hover:bg-slate-800 text-white text-xs gap-1.5 rounded-lg"
                          >
                            <Copy className="w-3.5 h-3.5" /> 카톡 피드백 복사
                          </Button>
                        </div>
                      </div>

                      {/* Retest & Makeup Date Schedule Bar (auto-injects into feedback wording) */}
                      {rec && (showRetestDatePicker || showMakeupDatePicker) && (
                        <div className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 bg-amber-50/70 border border-amber-200 rounded-xl text-xs">
                          <span className="text-[11px] font-black text-amber-900">
                            보충·재시험 일정 지정 (문구 자동 반영)
                          </span>
                          {showRetestDatePicker && (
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
                          )}
                          {showMakeupDatePicker && (
                            <label className="inline-flex items-center gap-1.5 font-bold text-amber-900">
                              <Calendar className="w-3.5 h-3.5 text-amber-700" />
                              <span>클리닉 보충 일자:</span>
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
                          {fb.isCustomEdited && (
                            <span className="text-[11px] text-amber-700">
                              ※ 직접 수정 상태에서는 &apos;자동 문구 복원&apos; 시 변경된 일자가 문구에 다시 반영됩니다.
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
                            <div className="font-bold text-slate-900">3. 다음 주 처방</div>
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
        )}
      </main>
    </div>
  );
}
