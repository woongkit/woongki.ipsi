"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  FileText,
  Flag,
  ListChecks,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { getClassesForDate, getLocalTodayIso, WK_CLASSES } from "@/lib/classes";
import { formatKoreanShortDate } from "@/lib/wk-ops";

export interface TaHandoverRow {
  task_date: string;
  content: string;
  acknowledged_at: string | null;
  acknowledged_by: string;
  updated_at: string;
}

export interface TaTaskRow {
  id: string;
  task_date: string;
  class_name: string;
  title: string;
  note: string;
  priority: "high" | "normal";
  is_done: boolean;
  completed_at: string | null;
  completed_by: string;
  sort_order: number;
  created_at: string;
}

const CLASS_OPTIONS = ["전체", ...WK_CLASSES.map((c) => c.id)];

const TASK_PRESETS = [
  { label: "출결 체크 & 지각·결석 공유", title: "당일 반 출결 체크 및 지각·결석 즉시 공유", className: "전체" },
  { label: "단어시험지 배부 & QR 오답 입력", title: "단어시험지 인쇄·배부 및 학생 QR(/vocab-check) 오답 입력 안내", className: "전체" },
  { label: "단어 QR → 클리닉 점수 일괄 반영", title: "/admin/vocab-check에서 단어 점수 클리닉 일괄 반영", className: "전체" },
  { label: "이전 수업 과제 검사 & 클리닉 입력", title: "이전 수업 과제 검사 및 /admin/clinic 입력·저장", className: "전체" },
  { label: "실시간 OMR 제출·반 오선택 확인", title: "/admin/omr에서 미니모고·교재 OMR 제출 인원 및 반 오선택 확인", className: "전체" },
  { label: "미완료 학생 강사 보고 & 보충 일자 기재", title: "클리닉 미완료 학생 강사님 확인 후 보충 일자·처리 메모 입력", className: "전체" },
];

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function sortTasks(list: TaTaskRow[]): TaTaskRow[] {
  return [...list].sort((a, b) => {
    if (a.is_done !== b.is_done) return a.is_done ? 1 : -1;
    if (a.priority !== b.priority) return a.priority === "high" ? -1 : 1;
    return a.created_at.localeCompare(b.created_at);
  });
}

export default function AdminTaTasksPage() {
  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const tomorrowIso = useMemo(() => getTomorrowIso(), []);

  const [taskDate, setTaskDate] = useState(todayIso);
  const [tasks, setTasks] = useState<TaTaskRow[]>([]);
  const [handover, setHandover] = useState<TaHandoverRow | null>(null);
  const [handoverDraft, setHandoverDraft] = useState("");
  const [savingHandover, setSavingHandover] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAssistant, setIsAssistant] = useState(false);

  // Create state (Teacher only)
  const [newClass, setNewClass] = useState("전체");
  const [newPriority, setNewPriority] = useState<"normal" | "high">("normal");
  const [newTitle, setNewTitle] = useState("");
  const [newNote, setNewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Edit state (Teacher only)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editClass, setEditClass] = useState("전체");
  const [editPriority, setEditPriority] = useState<"normal" | "high">("normal");

  const dayInfo = useMemo(() => getClassesForDate(taskDate), [taskDate]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      setIsAssistant(document.cookie.includes("admin_role_ui=assistant"));
    }
  }, []);

  async function loadTasks(targetDate: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/ta-tasks?date=${targetDate}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setTasks(sortTasks(json.tasks || []));
        const h = (json.handover as TaHandoverRow | null) || null;
        setHandover(h);
        setHandoverDraft(h?.content || "");
        if (json.role === "assistant") setIsAssistant(true);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks(taskDate);
  }, [taskDate]);

  async function handleSaveHandover() {
    setSavingHandover(true);
    try {
      const res = await fetch("/api/admin/ta-tasks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_date: taskDate,
          content: handoverDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "전달사항 저장 실패");
        return;
      }
      const saved = json.handover as TaHandoverRow;
      setHandover(saved);
      setHandoverDraft(saved?.content || "");
      toast.success(
        saved?.content?.trim()
          ? `${formatKoreanShortDate(taskDate)} 조교 전달사항을 저장했습니다.`
          : "전달사항을 비웠습니다."
      );
    } finally {
      setSavingHandover(false);
    }
  }

  async function handleToggleAcknowledge() {
    if (!handover?.content?.trim()) return;
    const nextAck = !handover.acknowledged_at;
    setSavingHandover(true);
    try {
      const res = await fetch("/api/admin/ta-tasks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_date: taskDate,
          action: "acknowledge",
          acknowledged: nextAck,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "확인 상태 변경 실패");
        return;
      }
      setHandover(json.handover as TaHandoverRow);
      toast.success(nextAck ? "전달사항을 확인 완료 처리했습니다." : "확인 표시를 해제했습니다.");
    } finally {
      setSavingHandover(false);
    }
  }

  async function handleCopyHandover() {
    const text = handoverDraft.trim() || handover?.content?.trim() || "";
    if (!text) return;
    const header = `[${formatKoreanShortDate(taskDate) || taskDate} 조교 전달사항]`;
    await navigator.clipboard.writeText(`${header}\n${text}`);
    toast.success("조교 전달사항을 복사했습니다.");
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    const lines = newTitle
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-•*\d.)\s]+/, "").trim())
      .filter(Boolean);

    if (lines.length === 0) {
      toast.error("업무 내용을 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        lines.length > 1
          ? {
              task_date: taskDate,
              class_name: newClass,
              items: lines.map((line, i) => ({
                task_date: taskDate,
                class_name: newClass,
                title: line,
                note: i === 0 ? newNote.trim() : "",
                priority: newPriority,
                sort_order: i,
              })),
            }
          : {
              task_date: taskDate,
              class_name: newClass,
              title: lines[0],
              note: newNote.trim(),
              priority: newPriority,
            };

      const res = await fetch("/api/admin/ta-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "등록 실패");
        return;
      }
      const added: TaTaskRow[] = json.tasks ? json.tasks : json.task ? [json.task] : [];
      setTasks((prev) => sortTasks([...prev, ...added]));
      setNewTitle("");
      setNewNote("");
      setNewPriority("normal");
      toast.success(
        added.length > 1 ? `업무 ${added.length}건이 등록되었습니다.` : "조교 업무가 등록되었습니다."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickPreset(title: string, className: string) {
    if (tasks.some((t) => t.title === title)) {
      toast("이미 오늘 업무 리스트에 등록되어 있습니다.");
      return;
    }
    const res = await fetch("/api/admin/ta-tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task_date: taskDate,
        class_name: newClass !== "전체" ? newClass : className,
        title,
        priority: "normal",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "추가 실패");
      return;
    }
    if (json.task) {
      setTasks((prev) => sortTasks([...prev, json.task]));
      toast.success("업무 리스트에 추가했습니다.");
    }
  }

  async function handleToggleDone(task: TaTaskRow) {
    const nextDone = !task.is_done;
    // Optimistic update
    setTasks((prev) =>
      sortTasks(
        prev.map((t) =>
          t.id === task.id
            ? {
                ...t,
                is_done: nextDone,
                completed_at: nextDone ? new Date().toISOString() : null,
                completed_by: nextDone ? (isAssistant ? "조교T" : "김웅기T") : "",
              }
            : t
        )
      )
    );

    const res = await fetch("/api/admin/ta-tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, is_done: nextDone }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "상태 변경 실패");
      loadTasks(taskDate);
      return;
    }
    if (json.task) {
      setTasks((prev) => sortTasks(prev.map((t) => (t.id === task.id ? json.task : t))));
    }
  }

  function startEdit(task: TaTaskRow) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditNote(task.note || "");
    setEditClass(task.class_name || "전체");
    setEditPriority(task.priority || "normal");
  }

  async function handleSaveEdit(id: string) {
    if (!editTitle.trim()) {
      toast.error("업무 내용을 입력해 주세요.");
      return;
    }
    const res = await fetch("/api/admin/ta-tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        title: editTitle.trim(),
        note: editNote.trim(),
        class_name: editClass,
        priority: editPriority,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "수정 실패");
      return;
    }
    setTasks((prev) => sortTasks(prev.map((t) => (t.id === id ? json.task : t))));
    setEditingId(null);
    toast.success("업무가 수정되었습니다.");
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/admin/ta-tasks?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("삭제 실패");
      return;
    }
    setTasks((prev) => prev.filter((t) => t.id !== id));
    toast.success("삭제했습니다.");
  }

  const doneCount = tasks.filter((t) => t.is_done).length;
  const pct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#111113]">
      <div className="max-w-4xl mx-auto px-5 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#111113] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              관리자 대시보드
            </Link>
            <div className="flex items-center gap-2.5">
              <ListChecks className="w-6 h-6 text-[#111113]" />
              <h1 className="text-[22px] font-black tracking-tight">조교 당일 업무 보드</h1>
              <span className="px-2 py-0.5 text-[11px] font-bold bg-[#111113] text-white">
                {isAssistant ? "조교 체크 모드" : "강사 작성·관리 모드"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {isAssistant
                ? "강사님이 지정한 오늘의 업무를 순서대로 진행하고 완료 시 체크해 주세요."
                : "날짜별·반별 조교 업무를 미리 적어두면 조교 로그인 직후 대시보드 최상단에 자동 표시됩니다."}
            </p>
          </div>

          {/* Date Controls */}
          <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 p-1.5 rounded-xl">
            <button
              type="button"
              onClick={() => setTaskDate(todayIso)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                taskDate === todayIso
                  ? "bg-[#111113] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              오늘 ({formatKoreanShortDate(todayIso)})
            </button>
            <button
              type="button"
              onClick={() => setTaskDate(tomorrowIso)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                taskDate === tomorrowIso
                  ? "bg-[#111113] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              내일 ({formatKoreanShortDate(tomorrowIso)})
            </button>
            <label className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-700">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <input
                type="date"
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className="bg-transparent focus:outline-none text-xs font-bold"
              />
            </label>
          </div>
        </div>

        {/* Freeform Prose Handover Card (줄글 전달사항 — 최상단) */}
        <div className="bg-white border-2 border-[#111113] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 bg-[#111113] text-white flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <FileText className="w-4 h-4" />
              <h2 className="text-[14.5px] font-black">
                {formatKoreanShortDate(taskDate)} 조교 전달사항 (줄글)
              </h2>
              {handover?.content?.trim() ? (
                handover.acknowledged_at ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10.5px] font-black tabular-nums">
                    {handover.acknowledged_by || "조교"} 확인 완료 ✓ (
                    {new Date(handover.acknowledged_at).toLocaleTimeString("ko-KR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    )
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-[#111113] text-[10.5px] font-black">
                    조교 확인 대기 중
                  </span>
                )
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              {(handoverDraft.trim() || handover?.content?.trim()) && (
                <button
                  type="button"
                  onClick={handleCopyHandover}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  카톡 복사
                </button>
              )}
            </div>
          </div>

          <div className="p-5 space-y-3">
            {isAssistant ? (
              handover?.content?.trim() ? (
                <div className="space-y-4">
                  <div className="bg-[#FAFAFB] border border-slate-200 rounded-xl p-4 text-[14px] text-[#111113] leading-relaxed whitespace-pre-wrap">
                    {handover.content}
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11.5px] text-slate-500">
                      {handover.updated_at &&
                        `마지막 수정: ${new Date(handover.updated_at).toLocaleTimeString("ko-KR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}`}
                    </span>
                    <button
                      type="button"
                      disabled={savingHandover}
                      onClick={handleToggleAcknowledge}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black cursor-pointer transition-colors ${
                        handover.acknowledged_at
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "bg-[#111113] text-white hover:bg-[#27272A]"
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {handover.acknowledged_at ? "확인 완료됨 ✓ (클릭해 취소)" : "전달사항 확인 완료"}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-4 text-center">
                  {formatKoreanShortDate(taskDate)}에 작성된 줄글 전달사항이 없습니다.
                </p>
              )
            ) : (
              <div className="space-y-3">
                <textarea
                  rows={5}
                  value={handoverDraft}
                  onChange={(e) => setHandoverDraft(e.target.value)}
                  placeholder={`조교에게 전달할 내용을 카톡 보내듯 편하게 줄글로 작성하세요.\n예) 오늘 심학1 결석했던 백이현·신승주·채연아 오면 워마 Day 04–06 단어시험 먼저 보게 해주시고, 심학3은 18시에 선클리닉 시작할 때 듣기 SET 03 바로 틀어주세요!`}
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl text-[13.5px] text-slate-900 leading-relaxed focus:outline-none focus:border-[#111113] bg-[#FAFAFB] focus:bg-white resize-y"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11.5px] text-slate-500">
                    저장하면 조교 대시보드(/admin)와 이 페이지 상단에 즉시 표시됩니다.
                  </span>
                  <div className="flex items-center gap-2">
                    {handoverDraft.trim() !== (handover?.content || "").trim() && (
                      <span className="text-[11px] font-bold text-amber-700">저장 필요</span>
                    )}
                    <button
                      type="button"
                      disabled={
                        savingHandover ||
                        handoverDraft.trim() === (handover?.content || "").trim()
                      }
                      onClick={handleSaveHandover}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111113] hover:bg-[#27272A] disabled:opacity-40 text-white text-xs font-black rounded-xl cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingHandover ? "저장 중..." : "전달사항 저장"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Date Summary & Progress Bar (Checklist) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14.5px] font-black text-[#111113]">
                세부 체크리스트 업무 (선택)
              </span>
              {dayInfo.classIds.length > 0 ? (
                <span className="px-2.5 py-0.5 bg-slate-100 text-slate-700 text-[11.5px] font-bold rounded-full">
                  수업 있는 반: {dayInfo.classIds.join(" · ")}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 bg-slate-100 text-slate-500 text-[11.5px] font-semibold rounded-full">
                  정규 수업 없는 요일
                </span>
              )}
            </div>
            <div className="text-xs font-black tabular-nums">
              완료 {doneCount} / {tasks.length}건{" "}
              <span className="text-slate-500 font-bold">({pct}%)</span>
            </div>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#111113] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Teacher-only Task Composer */}
        {!isAssistant && (
          <form
            onSubmit={handleAddTask}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[#111113]">
                {formatKoreanShortDate(taskDate)} 조교 업무 추가
              </h2>
              <span className="text-[11px] text-slate-500">
                줄바꿈으로 여러 줄 입력하면 한 번에 여러 업무가 등록됩니다
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-600">대상 반:</span>
              {CLASS_OPTIONS.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setNewClass(cls)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    newClass === cls
                      ? "bg-[#111113] text-white border-[#111113]"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                  }`}
                >
                  {cls}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setNewPriority((p) => (p === "high" ? "normal" : "high"))}
                className={`ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                  newPriority === "high"
                    ? "bg-[#DC2626] text-white border-[#DC2626]"
                    : "bg-white text-slate-600 border-slate-200 hover:border-[#DC2626]"
                }`}
              >
                <Flag className="w-3 h-3" />
                {newPriority === "high" ? "중요·우선 업무" : "일반 업무"}
              </button>
            </div>

            <textarea
              rows={2}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="예: 18시 전 심학3 단어시험지 5부 인쇄 및 클리닉실 세팅 (엔터로 여러 업무 동시 입력 가능)"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#111113] resize-y"
            />

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="세부 안내 메모 (선택 · 예: 교무실 왼쪽 프린터 용지함 사용)"
                className="flex-1 min-w-[200px] px-3.5 py-2 border border-slate-200 bg-slate-50 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-[#111113]"
              />
              <button
                type="submit"
                disabled={submitting || !newTitle.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111113] hover:bg-[#27272A] disabled:opacity-50 text-white text-xs font-black rounded-xl cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                {submitting ? "추가 중..." : "업무 등록"}
              </button>
            </div>

            {/* 1-Click Preset Chips */}
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <p className="text-[11px] font-bold text-slate-500">
                자주 쓰는 기본 루틴 1클릭 추가:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TASK_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => handleQuickPreset(p.title, p.className)}
                    className="px-2.5 py-1 bg-slate-50 hover:bg-[#111113] hover:text-white border border-slate-200 text-[11px] font-semibold text-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    + {p.label}
                  </button>
                ))}
              </div>
            </div>
          </form>
        )}

        {/* Task Checklist */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-400">업무 리스트 불러오는 중...</div>
          ) : tasks.length === 0 ? (
            <div className="py-16 text-center space-y-1.5">
              <ListChecks className="w-9 h-9 mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-600">
                {formatKoreanShortDate(taskDate)}에 등록된 조교 업무가 없습니다.
              </p>
              {!isAssistant && (
                <p className="text-xs text-slate-400">
                  위 입력창이나 1클릭 프리셋으로 당일 업무를 추가해 주세요.
                </p>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {tasks.map((task) => {
                const isEditing = editingId === task.id;

                if (isEditing && !isAssistant) {
                  return (
                    <div key={task.id} className="p-4 bg-slate-50 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {CLASS_OPTIONS.map((cls) => (
                          <button
                            key={cls}
                            type="button"
                            onClick={() => setEditClass(cls)}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold border cursor-pointer ${
                              editClass === cls
                                ? "bg-[#111113] text-white border-[#111113]"
                                : "bg-white text-slate-600 border-slate-200"
                            }`}
                          >
                            {cls}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setEditPriority((p) => (p === "high" ? "normal" : "high"))
                          }
                          className={`ml-auto px-2 py-0.5 rounded text-[11px] font-bold border cursor-pointer ${
                            editPriority === "high"
                              ? "bg-[#DC2626] text-white border-[#DC2626]"
                              : "bg-white text-slate-600 border-slate-200"
                          }`}
                        >
                          {editPriority === "high" ? "중요" : "일반"}
                        </button>
                      </div>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-bold focus:outline-none focus:border-[#111113]"
                      />
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="세부 메모"
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-[#111113]"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(task.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#111113] text-white text-xs font-bold rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> 저장
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> 취소
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={task.id}
                    className={`p-4 flex items-start gap-3 transition-colors ${
                      task.is_done ? "bg-slate-50/70" : "bg-white hover:bg-slate-50/40"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleDone(task)}
                      className="mt-0.5 shrink-0 cursor-pointer"
                      aria-label={task.is_done ? "완료 해제" : "완료 체크"}
                    >
                      {task.is_done ? (
                        <CheckCircle2 className="w-5 h-5 text-[#166534]" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300 hover:text-[#111113]" />
                      )}
                    </button>

                    <div
                      className="flex-1 min-w-0 cursor-pointer"
                      onClick={() => handleToggleDone(task)}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10.5px] font-bold rounded">
                          {task.class_name}
                        </span>
                        {task.priority === "high" && !task.is_done && (
                          <span className="px-2 py-0.5 bg-[#FCF2F1] text-[#DC2626] border border-[#FECACA] text-[10.5px] font-black rounded">
                            중요
                          </span>
                        )}
                        {task.is_done && task.completed_at && (
                          <span className="text-[11px] font-semibold text-[#166534] tabular-nums">
                            {new Date(task.completed_at).toLocaleTimeString("ko-KR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            완료{task.completed_by ? ` (${task.completed_by})` : ""}
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[14px] font-bold leading-snug ${
                          task.is_done ? "line-through text-slate-400" : "text-[#111113]"
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.note && (
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          · {task.note}
                        </p>
                      )}
                    </div>

                    {!isAssistant && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(task)}
                          title="수정"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#111113] hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(task.id)}
                          title="삭제"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
