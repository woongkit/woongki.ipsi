"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FileText,
  ClipboardList,
  CalendarCheck,
  Play,
  Users,
  Search,
  ChevronDown,
  ChevronUp,
  ListChecks,
  CheckCircle2,
  Circle,
  Plus,
} from "lucide-react";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import { WK_CLASSES, getLocalTodayIso, normalizeClassName } from "@/lib/classes";
import { formatKoreanShortDate } from "@/lib/wk-ops";

type CategoryKey = "exam" | "homework" | "clinic" | "materials" | "ops";

interface ExamRow {
  id: string;
  title: string;
  exam_date: string;
  type: string | null;
  target_class?: string | null;
  is_active?: boolean;
  is_published?: boolean;
}

interface StudentRow {
  id: string;
  name: string;
  class_name: string | null;
}

interface SubRow {
  exam_id: string;
  percentage: number | null;
}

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

const LEGACY_TOOLS = [
  {
    title: "구형 시험 피드백 카드",
    note: "일상 피드백은 '02 단어·클리닉·피드백'으로 통합됨",
    href: "/admin/feedback",
  },
  {
    title: "구형 시험 기반 클리닉 카드",
    note: "주간테스트 정밀 카드가 별도 필요할 때만 사용",
    href: "/admin/clinic-feedback",
  },
  {
    title: "구형 단어별 오답 PDF 관리",
    note: "회차별 100점·재시 관리는 '02 단어·클리닉·피드백' 사용",
    href: "/admin/vocab",
  },
  {
    title: "포털 방문 로그",
    note: "학생 접속 이력 확인이 필요할 때만 조회",
    href: "/admin/visits",
  },
];

export default function AdminPage() {
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [activeCategory, setActiveCategory] = useState<CategoryKey>("exam");
  const [searchQuery, setSearchQuery] = useState("");
  const [showLegacy, setShowLegacy] = useState(false);
  const [isAssistant, setIsAssistant] = useState(false);

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [submissions, setSubmissions] = useState<SubRow[]>([]);
  const [todayTasks, setTodayTasks] = useState<TaTaskItem[]>([]);
  const [quickTaskText, setQuickTaskText] = useState("");
  const [addingQuickTask, setAddingQuickTask] = useState(false);
  const [loading, setLoading] = useState(true);
  const todayIso = useMemo(() => getLocalTodayIso(), []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      setIsAssistant(document.cookie.includes("admin_role_ui=assistant"));
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadDashboard() {
      try {
        const supabase = createClient();
        const [{ data: stu }, { data: ex }, { data: subs }, taRes] = await Promise.all([
          supabase.from("students").select("id, name, class_name"),
          supabase
            .from("exams")
            .select("id, title, exam_date, type, target_class, is_active, is_published")
            .order("exam_date", { ascending: false })
            .limit(40),
          supabase.from("submissions").select("exam_id, percentage").gt("score", 0),
          fetch(`/api/admin/ta-tasks?date=${todayIso}`, { cache: "no-store" }).catch(() => null),
        ]);
        if (!mounted) return;
        setStudents((stu as StudentRow[]) || []);
        setExams((ex as ExamRow[]) || []);
        setSubmissions((subs as SubRow[]) || []);
        if (taRes && taRes.ok) {
          const taJson = await taRes.json();
          setTodayTasks((taJson.tasks as TaTaskItem[]) || []);
        }
      } catch {
        // Unconfigured Supabase handled gracefully
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      mounted = false;
    };
  }, []);

  const classCounts = useMemo(() => {
    const map: Record<string, number> = { all: students.length };
    for (const c of WK_CLASSES) map[c.id] = 0;
    for (const s of students) {
      const norm = normalizeClassName(s.class_name);
      map[norm] = (map[norm] || 0) + 1;
    }
    return map;
  }, [students]);

  const examStatsMap = useMemo(() => {
    const map = new Map<string, { count: number; avg: number }>();
    const grouped = new Map<string, number[]>();
    for (const sub of submissions) {
      if (!sub.exam_id) continue;
      const arr = grouped.get(sub.exam_id) || [];
      arr.push(Number(sub.percentage) || 0);
      grouped.set(sub.exam_id, arr);
    }
    for (const [id, arr] of grouped) {
      const avg = Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;
      map.set(id, { count: arr.length, avg });
    }
    return map;
  }, [submissions]);

  const regularExams = useMemo(
    () =>
      exams.filter((e) => {
        if (e.type === "homework") return false;
        if (selectedClass !== "all" && e.target_class && e.target_class !== "all") {
          if (normalizeClassName(e.target_class) !== selectedClass) return false;
        }
        if (searchQuery.trim() && !e.title.toLowerCase().includes(searchQuery.trim().toLowerCase())) {
          return false;
        }
        return true;
      }),
    [exams, selectedClass, searchQuery]
  );

  const homeworkItems = useMemo(
    () =>
      exams.filter((e) => {
        if (e.type !== "homework") return false;
        if (selectedClass !== "all" && e.target_class && e.target_class !== "all") {
          if (normalizeClassName(e.target_class) !== selectedClass) return false;
        }
        if (searchQuery.trim() && !e.title.toLowerCase().includes(searchQuery.trim().toLowerCase())) {
          return false;
        }
        return true;
      }),
    [exams, selectedClass, searchQuery]
  );

  const activeClassDef = WK_CLASSES.find((c) => c.id === selectedClass);

  const categories: Array<{
    key: CategoryKey;
    label: string;
    countLabel: string;
    icon: typeof FileText;
  }> = [
    { key: "exam", label: "정규 TEST · OMR", countLabel: `${regularExams.length + 2}건`, icon: FileText },
    { key: "homework", label: "과제 OMR", countLabel: `${homeworkItems.length}건`, icon: ClipboardList },
    { key: "clinic", label: "출결·클리닉", countLabel: "2개 모듈", icon: CalendarCheck },
    { key: "materials", label: "자료·영상", countLabel: "3개 모듈", icon: Play },
    { key: "ops", label: isAssistant ? "원생 관리" : "원생·정산", countLabel: `${students.length}명`, icon: Users },
  ];

  const activeCategoryLabel = categories.find((c) => c.key === activeCategory)?.label || "정규 TEST";

  const staticModuleRows: Record<
    "clinic" | "materials" | "ops",
    Array<{ cls: string; title: string; date: string; pill: string; tone: "live" | "retest" | "weak"; href: string }>
  > = {
    clinic: [
      {
        cls: "출결",
        title: "오늘 출결 체크 (출석 · 지각 · 결석 · 조퇴 1클릭)",
        date: "당월 누적",
        pill: "실시간 집계",
        tone: "live",
        href: "/admin/attendance",
      },
      {
        cls: "클리닉",
        title: "단어 100점(90↓ 자동 재시) · 클리닉 A/B/C · 주간 피드백",
        date: "주간 운영",
        pill: "재시 자동분류",
        tone: "retest",
        href: "/admin/clinic",
      },
    ],
    materials: [
      {
        cls: "자료실",
        title: "교하1 · 심학1 · 심학2 · 심학3 반별 학습 자료 배포",
        date: "반별 공개",
        pill: "자료",
        tone: "live",
        href: "/admin/resources",
      },
      {
        cls: "영상",
        title: "수업 복습 영상 · 결석 보강 YouTube 강의 관리",
        date: "복습 보강",
        pill: "복습 영상",
        tone: "live",
        href: "/admin/lecture",
      },
      {
        cls: "공지",
        title: "실시간 공지사항 · 상단 고정 알림 작성",
        date: "전체 공지",
        pill: "공지",
        tone: "live",
        href: "/admin/notice",
      },
    ],
    ops: [
      {
        cls: "등록",
        title: "원생 3초 일괄 등록 · 연락처(.vcf) · Step 4~6 온보딩",
        date: "신규 원생",
        pill: "온보딩",
        tone: "live",
        href: "/admin/onboarding",
      },
      {
        cls: "원생",
        title: `전체 재원생 목록 · 반 이동 · 학번 코드 관리 (${students.length}명)`,
        date: "재원생 DB",
        pill: `${students.length}명`,
        tone: "live",
        href: "/admin/students",
      },
      ...(isAssistant
        ? []
        : [
            {
              cls: "정산",
              title: "비율제 매출 · 수강료 × 정산 비율 × 3.3% 세후 실수령",
              date: "월간 정산",
              pill: "시뮬레이터",
              tone: "retest" as const,
              href: "/admin/finance",
            },
          ]),
    ],
  };

  const workflows = [
    {
      index: "01",
      metric: "오늘 4개 반",
      title: "출결 체크",
      footer: "출석·지각·결석 1클릭 · 당월 누적",
      href: "/admin/attendance",
    },
    {
      index: "02",
      metric: "90점↓ 재시",
      title: "단어·클리닉·재시험·피드백",
      footer: "클리닉 A/B/C · 학부모 피드백",
      href: "/admin/clinic",
    },
    {
      index: "03",
      metric: "실시간 OMR",
      title: "웹 OMR · 문항별 오답률 TOP",
      footer: "마더텅 고2 미니모고 1회 · ANTIFREEZE VOL.1",
      href: "/admin/omr",
    },
    {
      index: "04",
      metric: `${students.length}명`,
      title: "원생 등록·연락처(.vcf)·온보딩",
      footer: "교하1 · 심학1 · 심학2 · 심학3",
      href: "/admin/onboarding",
    },
    {
      index: "05",
      metric: "반별 배포",
      title: "반별 자료·복습 영상·공지",
      footer: "자료실 · 복습 영상 · 공지사항",
      href: "/admin/resources",
    },
    ...(isAssistant
      ? []
      : [
          {
            index: "06",
            metric: "비율제 3.3%",
            title: "비율제 매출·정산",
            footer: "반별 원생 × 수강료 실수령 시뮬레이터",
            href: "/admin/finance",
          },
        ]),
  ];

  const currentListCount =
    activeCategory === "exam"
      ? regularExams.length
      : activeCategory === "homework"
      ? homeworkItems.length
      : staticModuleRows[activeCategory].length;

  async function handleToggleTodayTask(task: TaTaskItem) {
    const nextDone = !task.is_done;
    setTodayTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, is_done: nextDone } : t))
    );
    const res = await fetch("/api/admin/ta-tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, is_done: nextDone }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.task) {
        setTodayTasks((prev) => prev.map((t) => (t.id === task.id ? json.task : t)));
      }
    }
  }

  async function handleQuickAddTodayTask(e: React.FormEvent) {
    e.preventDefault();
    const title = quickTaskText.trim();
    if (!title) return;
    setAddingQuickTask(true);
    try {
      const res = await fetch("/api/admin/ta-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_date: todayIso,
          class_name: selectedClass === "all" ? "전체" : selectedClass,
          title,
          priority: "normal",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "등록 실패");
        return;
      }
      if (json.task) {
        setTodayTasks((prev) => [...prev, json.task]);
        setQuickTaskText("");
        toast.success("오늘의 조교 업무에 등록했습니다.");
      }
    } finally {
      setAddingQuickTask(false);
    }
  }

  const todayDoneCount = todayTasks.filter((t) => t.is_done).length;

  return (
    <main>
      {/* ── Class Filter Bar (1:1 Juice AI) ── */}
      <div className="px-5 sm:px-8 py-3.5 border-b border-[#EEEEEE] flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="반 필터">
          <button
            type="button"
            onClick={() => setSelectedClass("all")}
            className={`inline-flex items-center gap-1.5 text-[13px] font-medium px-3 py-1.5 border transition-colors wk-nums ${
              selectedClass === "all"
                ? "bg-[#111113] border-[#111113] text-white"
                : "bg-white border-[#D4D6DC] text-[#08090A] hover:border-[#666666] hover:bg-[#F4F5F7]"
            }`}
          >
            <span>전체</span>
            <span className={`text-[11px] ${selectedClass === "all" ? "text-white/75" : "text-[#888888]"}`}>
              {classCounts.all}
            </span>
          </button>

          {WK_CLASSES.map((cls) => {
            const active = selectedClass === cls.id;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => setSelectedClass(cls.id)}
                className={`inline-flex items-center gap-1.5 text-[13px] font-medium px-3 py-1.5 border transition-colors wk-nums ${
                  active
                    ? "bg-[#111113] border-[#111113] text-white"
                    : "bg-white border-[#D4D6DC] text-[#08090A] hover:border-[#666666] hover:bg-[#F4F5F7]"
                }`}
              >
                <span>{cls.id}</span>
                <span className={`text-[11px] ${active ? "text-white/75" : "text-[#888888]"}`}>
                  {classCounts[cls.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="text-[12px] text-[#666666] wk-nums">
          {activeClassDef
            ? `${activeClassDef.label} · ${activeClassDef.schedule}`
            : "교하1 수·토 · 심학1 화·목 · 심학2 월·수 · 심학3 화·토"}
        </div>
      </div>

      {/* ── Section 0: Today's TA Task Checklist (Always visible at top for TA & Teacher) ── */}
      <section className="px-5 sm:px-8 py-6 border-b border-[#EEEEEE] bg-[#FAFAFB]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-[#111113]" />
            <h2 className="text-[15px] font-black text-[#111113] tracking-tight">
              오늘의 조교 업무 ({formatKoreanShortDate(todayIso)})
            </h2>
            <span className="px-2 py-0.5 bg-[#111113] text-white text-[11px] font-bold wk-nums">
              {todayDoneCount}/{todayTasks.length} 완료
            </span>
          </div>
          <Link
            href="/admin/ta-tasks"
            className="text-[12px] font-bold text-[#111113] border border-[#111113] bg-white px-3 py-1 hover:bg-[#111113] hover:text-white transition-colors"
          >
            {isAssistant ? "업무 보드 전체 보기 →" : "날짜별 업무 작성 · 관리 →"}
          </Link>
        </div>

        {todayTasks.length === 0 ? (
          <p className="text-[12.5px] text-[#71717A] py-2">
            {isAssistant
              ? "오늘 등록된 별도 지시 업무가 없습니다. 기본 클리닉 5단계 루틴을 진행해 주세요."
              : "오늘 등록된 조교 업무가 없습니다. 아래에서 바로 1줄 추가하거나 [날짜별 업무 작성·관리]에서 미리 등록해 두세요."}
          </p>
        ) : (
          <div className="bg-white border border-[#E4E4E7] divide-y divide-[#EEEEEE]">
            {todayTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => handleToggleTodayTask(task)}
                className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                  task.is_done ? "bg-[#FAFAFB]" : "hover:bg-[#F7F7F8]"
                }`}
              >
                {task.is_done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 bg-[#F4F4F5] text-[#3F3F46] text-[10.5px] font-bold">
                      {task.class_name}
                    </span>
                    {task.priority === "high" && !task.is_done && (
                      <span className="px-1.5 py-0.5 bg-[#FCF2F1] text-[#DC2626] text-[10.5px] font-black">
                        중요
                      </span>
                    )}
                    <span
                      className={`text-[13.5px] font-bold ${
                        task.is_done ? "line-through text-[#A1A1AA]" : "text-[#111113]"
                      }`}
                    >
                      {task.title}
                    </span>
                  </div>
                  {task.note && (
                    <p className="text-[11.5px] text-[#71717A] mt-0.5">· {task.note}</p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}

        {!isAssistant && (
          <form onSubmit={handleQuickAddTodayTask} className="mt-3 flex gap-2">
            <input
              type="text"
              value={quickTaskText}
              onChange={(e) => setQuickTaskText(e.target.value)}
              placeholder={`오늘(${formatKoreanShortDate(todayIso)}) 조교 업무 1줄 빠른 추가 (대상 반: ${
                selectedClass === "all" ? "전체" : selectedClass
              })`}
              className="flex-1 px-3 py-2 bg-white border border-[#D4D6DC] text-[12.5px] focus:outline-none focus:border-[#111113]"
            />
            <button
              type="submit"
              disabled={addingQuickTask || !quickTaskText.trim()}
              className="inline-flex items-center gap-1 px-3.5 py-2 bg-[#111113] text-white text-[12px] font-bold disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              추가
            </button>
          </form>
        )}
      </section>

      {/* ── Section 1: Test & Operations Archive (Hairline Category Strip + List) ── */}
      <section className="px-5 sm:px-8 py-8 border-b border-[#EEEEEE]">
        <div className="flex items-baseline justify-between gap-4 mb-5 flex-wrap">
          <h2 className="ja-section-title">시험 및 운영 아카이브</h2>
          <span className="text-[12px] text-[#666666] wk-nums">
            {activeCategoryLabel} · {selectedClass === "all" ? `전체 ${students.length}명` : `${selectedClass} ${classCounts[selectedClass] ?? 0}명`}
          </span>
        </div>

        {/* 5-Column Hairline Category Strip (NO rounded boxes, 1px rules only) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 border-t border-b border-[#EEEEEE] mb-5">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const active = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={`flex flex-col justify-between gap-6 px-5 py-4.5 text-left border-r border-b lg:border-b-0 border-[#EEEEEE] last:border-r-0 transition-colors ${
                  active
                    ? "bg-[#111113] text-white"
                    : "bg-white text-[#08090A] hover:bg-[#F4F5F7]"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[13px] font-semibold">{cat.label}</span>
                  <span className={`text-[11px] wk-nums ${active ? "text-white/70" : "text-[#888888]"}`}>
                    {cat.countLabel}
                  </span>
                </div>
                <Icon className="w-5 h-5 opacity-85" strokeWidth={1.5} />
              </button>
            );
          })}
        </div>

        {/* Hairline Search Toolbar */}
        <div className="flex items-center justify-between gap-4 mb-3 flex-wrap">
          <label className="flex items-center gap-2 border-b border-[#D4D6DC] focus-within:border-[#08090A] py-1.5 w-full sm:w-[300px] transition-colors">
            <Search className="w-4 h-4 text-[#888888] shrink-0" strokeWidth={1.75} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="시험명 또는 반 검색"
              className="w-full text-[13px] text-[#08090A] placeholder:text-[#888888] bg-transparent border-none outline-none"
            />
          </label>
          <div className="flex items-center gap-4">
            <span className="text-[12px] text-[#666666] wk-nums">{currentListCount}건 표시</span>
            {(activeCategory === "exam" || activeCategory === "homework") && (
              <Link
                href={activeCategory === "exam" ? "/admin/exams/new" : "/admin/homework/new"}
                className="text-[12px] font-medium text-[#08090A] underline underline-offset-4 hover:opacity-70"
              >
                ＋ 새로 등록
              </Link>
            )}
          </div>
        </div>

        {/* Hairline Tabular List */}
        <div className="w-full border-t border-[#EEEEEE]">
          {activeCategory === "exam" && (
            <>
              <div className="grid grid-cols-[64px_1fr_auto] sm:grid-cols-[76px_1fr_140px_64px] items-center gap-3 sm:gap-4 px-2 py-3.5 border-b border-[#EEEEEE] bg-[#FAFAFB] hover:bg-[#F4F5F7] transition-colors group">
                <span className="text-[11px] font-bold text-[#111113]">심학2</span>
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <span className="text-[14px] font-bold text-[#08090A] truncate">
                    [무로그인 웹 OMR] 마더텅 고2 미니모고 1회차 (12문항)
                  </span>
                  <span className="text-[11px] text-[#888888] shrink-0 wk-nums">
                    LIVE OMR
                  </span>
                </div>
                <div className="flex justify-start">
                  <span className="inline-flex items-center text-[11px] font-semibold px-2.5 py-1 wk-chip-live">
                    오답률 실시간 집계
                  </span>
                </div>
                <Link
                  href="/admin/omr"
                  className="hidden sm:block text-[12px] font-bold text-[#08090A] text-right"
                >
                  열기
                </Link>
              </div>
              <div className="grid grid-cols-[64px_1fr_auto] sm:grid-cols-[76px_1fr_140px_64px] items-center gap-3 sm:gap-4 px-2 py-3.5 border-b border-[#EEEEEE] bg-[#FAFAFB] hover:bg-[#F4F5F7] transition-colors group">
                <span className="text-[11px] font-bold text-[#111113]">고1</span>
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <span className="text-[14px] font-bold text-[#08090A] truncate">
                    [무로그인 웹 OMR] ANTIFREEZE! VOL. 1 (80문항 · DAY 01~08)
                  </span>
                  <span className="text-[11px] text-[#888888] shrink-0 wk-nums">
                    LIVE OMR
                  </span>
                </div>
                <div className="flex justify-start">
                  <span className="inline-flex items-center text-[11px] font-semibold px-2.5 py-1 wk-chip-live">
                    DAY 필터 지원
                  </span>
                </div>
                <Link
                  href="/admin/omr"
                  className="hidden sm:block text-[12px] font-bold text-[#08090A] text-right"
                >
                  열기
                </Link>
              </div>
              {loading ? (
                <div className="py-8 text-center text-[13px] text-[#666666] border-b border-[#EEEEEE]">
                  데이터를 불러오는 중입니다...
                </div>
              ) : regularExams.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[#666666] border-b border-[#EEEEEE] space-y-3">
                  <p>조건에 맞는 정규 시험이 없습니다.</p>
                  <Link
                    href="/admin/exams/new"
                    className="inline-flex items-center px-3.5 py-1.5 bg-[#111113] text-white text-[12px] font-medium"
                  >
                    ＋ 첫 시험 만들기
                  </Link>
                </div>
              ) : (
                regularExams.slice(0, 8).map((ex) => {
                  const st = examStatsMap.get(ex.id);
                  const tone = st ? (st.avg >= 80 ? "wk-chip-live" : st.avg >= 65 ? "wk-chip-amber" : "wk-chip-rose") : "wk-chip-neutral";
                  return (
                    <div
                      key={ex.id}
                      className="grid grid-cols-[64px_1fr_auto] sm:grid-cols-[76px_1fr_140px_64px] items-center gap-3 sm:gap-4 px-2 py-3.5 border-b border-[#EEEEEE] hover:bg-[#F4F5F7] transition-colors group"
                    >
                      <span className="text-[11px] font-semibold text-[#333333]">
                        {ex.target_class && ex.target_class !== "all" ? ex.target_class : "전체"}
                      </span>
                      <div className="flex items-baseline gap-2.5 min-w-0">
                        <span className="text-[14px] font-medium text-[#08090A] truncate">
                          {ex.title}
                        </span>
                        <span className="text-[11px] text-[#888888] shrink-0 wk-nums">
                          {ex.exam_date?.slice(5) || ""}
                        </span>
                      </div>
                      <div className="flex justify-start">
                        <span className={`inline-flex items-center text-[11px] font-semibold px-2.5 py-1 wk-nums ${tone}`}>
                          {st ? `평균 ${st.avg}점 (${st.count}명)` : ex.is_active ? "진행 중" : "채점 대기"}
                        </span>
                      </div>
                      <Link
                        href={`/admin/results/${ex.id}`}
                        className="hidden sm:block text-[12px] font-medium text-[#666666] group-hover:text-[#08090A] text-right transition-colors"
                      >
                        열기
                      </Link>
                    </div>
                  );
                })
              )}
            </>
          )}

          {activeCategory === "homework" && (
            <>
              {homeworkItems.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[#666666] border-b border-[#EEEEEE] space-y-3">
                  <p>등록된 과제 OMR이 없습니다.</p>
                  <Link
                    href="/admin/homework"
                    className="inline-flex items-center px-3.5 py-1.5 bg-[#111113] text-white text-[12px] font-medium"
                  >
                    과제 관리 열기
                  </Link>
                </div>
              ) : (
                homeworkItems.slice(0, 8).map((hw) => {
                  const st = examStatsMap.get(hw.id);
                  return (
                    <div
                      key={hw.id}
                      className="grid grid-cols-[64px_1fr_auto] sm:grid-cols-[76px_1fr_140px_64px] items-center gap-3 sm:gap-4 px-2 py-3.5 border-b border-[#EEEEEE] hover:bg-[#F4F5F7] transition-colors group"
                    >
                      <span className="text-[11px] font-semibold text-[#333333]">과제</span>
                      <div className="flex items-baseline gap-2.5 min-w-0">
                        <span className="text-[14px] font-medium text-[#08090A] truncate">
                          {hw.title}
                        </span>
                        <span className="text-[11px] text-[#888888] shrink-0 wk-nums">
                          {hw.exam_date?.slice(5) || ""}
                        </span>
                      </div>
                      <div>
                        <span className="inline-flex items-center text-[11px] font-semibold px-2.5 py-1 wk-chip-live wk-nums">
                          {st ? `평균 ${st.avg}점 (${st.count}명)` : "과제 OPEN"}
                        </span>
                      </div>
                      <Link
                        href={`/admin/homework/${hw.id}`}
                        className="hidden sm:block text-[12px] font-medium text-[#666666] group-hover:text-[#08090A] text-right"
                      >
                        열기
                      </Link>
                    </div>
                  );
                })
              )}
            </>
          )}

          {(activeCategory === "clinic" ||
            activeCategory === "materials" ||
            activeCategory === "ops") &&
            staticModuleRows[activeCategory].map((row) => {
              const toneClass =
                row.tone === "live"
                  ? "wk-chip-live"
                  : row.tone === "retest"
                  ? "wk-chip-amber"
                  : "wk-chip-rose";
              return (
                <Link
                  key={row.href}
                  href={row.href}
                  className="grid grid-cols-[64px_1fr_auto] sm:grid-cols-[76px_1fr_140px_64px] items-center gap-3 sm:gap-4 px-2 py-3.5 border-b border-[#EEEEEE] hover:bg-[#F4F5F7] transition-colors group"
                >
                  <span className="text-[11px] font-semibold text-[#333333]">{row.cls}</span>
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span className="text-[14px] font-medium text-[#08090A] truncate">
                      {row.title}
                    </span>
                    <span className="text-[11px] text-[#888888] shrink-0">{row.date}</span>
                  </div>
                  <div>
                    <span className={`inline-flex items-center text-[11px] font-semibold px-2.5 py-1 ${toneClass}`}>
                      {row.pill}
                    </span>
                  </div>
                  <span className="hidden sm:block text-[12px] font-medium text-[#666666] group-hover:text-[#08090A] text-right">
                    열기
                  </span>
                </Link>
              );
            })}
        </div>
      </section>

      {/* ── Section 2: 6 Core Operational Workflows Swiss Hairline Grid (NO Box Prisons) ── */}
      <section className="px-5 sm:px-8 py-8 border-b border-[#EEEEEE]">
        <div className="flex items-baseline justify-between gap-4 mb-5">
          <h2 className="ja-section-title">핵심 운영 워크플로우</h2>
          <span className="text-[12px] text-[#666666] wk-nums">01 — 06</span>
        </div>

        <div className="ja-workflow-grid">
          {workflows.map((wf) => (
            <Link key={wf.href} href={wf.href} className="ja-workflow-cell group">
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[11px] font-bold text-[#888888] tracking-[0.08em] wk-nums">
                    {wf.index}
                  </span>
                  <span className="text-[12px] font-medium text-[#666666] wk-nums">
                    {wf.metric}
                  </span>
                </div>
                <h3 className="text-[16px] font-semibold text-[#08090A] tracking-[-0.01em] mt-1.5">
                  {wf.title}
                </h3>
              </div>

              <div className="flex items-center justify-between text-[12px] text-[#666666]">
                <span>{wf.footer}</span>
                <span className="font-medium text-[#08090A] group-hover:translate-x-0.5 transition-transform">
                  열기 →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Collapsible Auxiliary / Legacy Tools (Minimal Hairline Toggle) ── */}
      <section className="px-5 sm:px-8 py-5">
        <button
          type="button"
          onClick={() => setShowLegacy((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#666666] hover:text-[#08090A] transition-colors"
        >
          <span>보조 · 구버전 도구 ({LEGACY_TOOLS.length})</span>
          {showLegacy ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showLegacy && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#EEEEEE]">
            {LEGACY_TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="py-4 pr-4 border-b border-[#EEEEEE] hover:bg-[#F4F5F7] transition-colors block"
              >
                <p className="text-[13px] font-semibold text-[#08090A]">{tool.title}</p>
                <p className="text-[11.5px] text-[#666666] mt-1 leading-snug">{tool.note}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
