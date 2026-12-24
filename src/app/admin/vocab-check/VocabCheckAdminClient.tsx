"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import toast from "react-hot-toast";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { getLocalTodayIso, normalizeClassName } from "@/lib/classes";
import {
  parseWordListText,
  VOCAB_CLASS_OPTIONS,
  type VocabCheckSession,
  type VocabCheckSubmission,
  type VocabClassId,
} from "@/lib/vocab-check";
import { getStudentDateStatus, type OnboardingState } from "@/lib/wk-ops";

interface RosterStudent {
  id: string;
  name: string;
  class_name: string | null;
  onboarding?: OnboardingState | null;
  memo?: string | null;
}

const QUICK_TOTALS = [30, 40, 50, 60, 80, 100];
const CLASS_FILTERS: Array<"전체" | VocabClassId> = ["전체", ...VOCAB_CLASS_OPTIONS];

export function VocabCheckAdminClient() {
  const [sessions, setSessions] = useState<VocabCheckSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [submissions, setSubmissions] = useState<VocabCheckSubmission[]>([]);
  const [rosterStudents, setRosterStudents] = useState<RosterStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showQr, setShowQr] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [classFilter, setClassFilter] = useState<"전체" | VocabClassId>("전체");
  const [syncing, setSyncing] = useState(false);

  // Create form state
  const [newTitle, setNewTitle] = useState("");
  const [newClass, setNewClass] = useState<string>("전체");
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newTotal, setNewTotal] = useState<number>(50);
  const [newPassScore, setNewPassScore] = useState<number>(90);
  const [newWordText, setNewWordText] = useState("");
  const [creating, setCreating] = useState(false);

  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const fetchData = useCallback(
    async (targetSessionId?: string, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const qs = targetSessionId
          ? `?sessionId=${encodeURIComponent(targetSessionId)}`
          : "";
        const res = await fetch(`/api/admin/vocab-check${qs}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "불러오기 실패");
        const list: VocabCheckSession[] = data.sessions || [];
        setSessions(list);
        const picked = targetSessionId || data.selectedSessionId || list[0]?.id || "";
        setSelectedSessionId(picked);
        setSubmissions((data.submissions as VocabCheckSubmission[]) || []);
        if (Array.isArray(data.students)) {
          setRosterStudents(data.students as RosterStudent[]);
        }
        if (list.length === 0) setShowCreate(true);
      } catch (err: unknown) {
        if (!silent) {
          toast.error(err instanceof Error ? err.message : "조회 중 오류가 발생했습니다.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const sessParam = sp.get("session") || sp.get("sessionId") || undefined;
      fetchData(sessParam);
    } else {
      fetchData();
    }
  }, [fetchData]);

  useEffect(() => {
    if (!autoRefresh || !selectedSessionId) return;
    const timer = setInterval(() => {
      fetchData(selectedSessionId, true);
    }, 10000);
    return () => clearInterval(timer);
  }, [autoRefresh, selectedSessionId, fetchData]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId]
  );

  const qrUrl = useMemo(() => {
    if (!activeSession) return "";
    return `${origin || ""}/vocab-check?session=${activeSession.id}`;
  }, [origin, activeSession]);

  useEffect(() => {
    if (!showQr || !qrUrl || !qrCanvasRef.current) return;
    QRCode.toCanvas(qrCanvasRef.current, qrUrl, {
      width: 196,
      margin: 2,
      color: { dark: "#111113", light: "#FFFFFF" },
    }).catch(() => {});
  }, [showQr, qrUrl]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      toast.error("단어시험 제목을 입력해 주세요.");
      return;
    }
    setCreating(true);
    try {
      const wordMap = newWordText.trim() ? parseWordListText(newWordText) : {};
      const res = await fetch("/api/admin/vocab-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          class_name: newClass,
          test_date: newDate,
          total_questions: newTotal,
          pass_score: newPassScore,
          word_map: wordMap,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "생성 실패");
      const created = data.session as VocabCheckSession;
      setSessions((prev) => [created, ...prev]);
      setSelectedSessionId(created.id);
      setSubmissions([]);
      setNewTitle("");
      setNewWordText("");
      setShowCreate(false);
      setShowQr(true);
      toast.success(`"${created.title}" 단어 오답 QR이 생성되었습니다!`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "생성 중 오류");
    } finally {
      setCreating(false);
    }
  };

  const handleSelectSession = (id: string) => {
    setSelectedSessionId(id);
    setClassFilter("전체");
    fetchData(id);
  };

  const handleToggleActive = async (sess: VocabCheckSession) => {
    const res = await fetch("/api/admin/vocab-check", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_active",
        sessionId: sess.id,
        is_active: !sess.is_active,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setSessions((prev) =>
        prev.map((s) => (s.id === sess.id ? data.session : s))
      );
      toast.success(data.session.is_active ? "QR 접수를 열었습니다." : "QR 접수를 마감했습니다.");
    }
  };

  const handleDeleteSession = async (sess: VocabCheckSession) => {
    if (!window.confirm(`"${sess.title}" 단어시험과 제출 기록을 모두 삭제할까요?`)) return;
    const res = await fetch(`/api/admin/vocab-check?sessionId=${encodeURIComponent(sess.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const rest = sessions.filter((s) => s.id !== sess.id);
      setSessions(rest);
      const nextId = rest[0]?.id || "";
      setSelectedSessionId(nextId);
      if (nextId) fetchData(nextId);
      else setSubmissions([]);
      toast.success("단어시험 세션을 삭제했습니다.");
    }
  };

  const handleDeleteSubmission = async (sub: VocabCheckSubmission) => {
    if (!window.confirm(`${sub.class_name} ${sub.student_name} 단어 오답 기록을 삭제할까요?`)) return;
    const res = await fetch(`/api/admin/vocab-check?submissionId=${encodeURIComponent(sub.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSubmissions((prev) => prev.filter((s) => s.id !== sub.id));
      toast.success("제출 기록을 삭제했습니다.");
    }
  };

  const handleSyncToClinic = async () => {
    if (!activeSession || syncing) return;
    if (submissions.length === 0) {
      toast.error("반영할 제출 기록이 없습니다.");
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/vocab-check", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sync_daily_records",
          sessionId: activeSession.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "동기화 실패");
      if (data.unmatchedNames?.length > 0) {
        toast.success(
          `${data.syncedCount}명 클리닉 반영 완료 (DB 미일치: ${data.unmatchedNames.join(", ")})`,
          { duration: 5000 }
        );
      } else {
        toast.success(
          `${data.syncedCount}명 단어 점수·재시험 여부가 클리닉(${data.recordDate})에 반영되었습니다!`
        );
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "반영 중 오류");
    } finally {
      setSyncing(false);
    }
  };

  const filteredSubmissions = useMemo(() => {
    if (classFilter === "전체") return submissions;
    return submissions.filter((s) => s.class_name === classFilter);
  }, [submissions, classFilter]);

  const rosterStatus = useMemo(() => {
    if (!activeSession) {
      return {
        totalExpected: 0,
        submittedRosterCount: 0,
        missingStudents: [] as Array<{ id: string; name: string; className: string }>,
        preEnrollmentExcluded: [] as Array<{
          id: string;
          name: string;
          className: string;
          firstDayLabel: string;
        }>,
        showClassBadge: false,
      };
    }

    const sessionCls =
      activeSession.class_name && activeSession.class_name !== "전체"
        ? normalizeClassName(activeSession.class_name)
        : null;
    const targetClasses = new Set<string>(
      classFilter !== "전체"
        ? [classFilter]
        : sessionCls
          ? [sessionCls]
          : [...VOCAB_CLASS_OPTIONS]
    );
    const refDate =
      activeSession.test_date && /^\d{4}-\d{2}-\d{2}$/.test(activeSession.test_date)
        ? activeSession.test_date
        : getLocalTodayIso();

    const activeRoster: Array<{ id: string; name: string; className: string }> = [];
    const preEnrollmentExcluded: Array<{
      id: string;
      name: string;
      className: string;
      firstDayLabel: string;
    }> = [];

    for (const stu of rosterStudents) {
      const cls = normalizeClassName(stu.class_name);
      if (!targetClasses.has(cls)) continue;
      const dateStatus = getStudentDateStatus(stu, refDate);
      if (dateStatus.status === "before_start") {
        preEnrollmentExcluded.push({
          id: stu.id,
          name: stu.name,
          className: cls,
          firstDayLabel: dateStatus.firstDayLabel,
        });
      } else {
        activeRoster.push({ id: stu.id, name: stu.name, className: cls });
      }
    }

    const subKeySet = new Set(
      filteredSubmissions.map(
        (s) => `${normalizeClassName(s.class_name)}::${s.student_name.trim()}`
      )
    );
    const subNameSet = new Set(
      filteredSubmissions.map((s) => s.student_name.trim())
    );

    const missingStudents: Array<{ id: string; name: string; className: string }> = [];
    let submittedRosterCount = 0;

    for (const stu of activeRoster) {
      const stuName = stu.name.trim();
      const hasDup =
        activeRoster.filter((o) => o.name.trim() === stuName).length > 1;
      const submitted =
        subKeySet.has(`${stu.className}::${stuName}`) ||
        (!hasDup && subNameSet.has(stuName));
      if (submitted) {
        submittedRosterCount += 1;
      } else {
        missingStudents.push(stu);
      }
    }

    return {
      totalExpected: activeRoster.length,
      submittedRosterCount,
      missingStudents,
      preEnrollmentExcluded,
      showClassBadge: targetClasses.size > 1,
    };
  }, [activeSession, rosterStudents, classFilter, filteredSubmissions]);

  const handleCopyMissingReminder = async () => {
    if (!activeSession || rosterStatus.missingStudents.length === 0) return;
    const names = rosterStatus.missingStudents
      .map((s) => (rosterStatus.showClassBadge ? `${s.name}(${s.className})` : s.name))
      .join(", ");
    const msg = [
      `[${activeSession.class_name}] ${activeSession.title} 단어 오답 QR 미제출자 (${rosterStatus.missingStudents.length}명)`,
      `미제출: ${names}`,
      ``,
      `채점 후 틀린 번호를 아래 링크에 입력해 주세요!`,
      `▶ ${qrUrl}`,
    ].join("\n");
    await navigator.clipboard.writeText(msg);
    toast.success("단어 QR 미제출자 안내 문구를 복사했습니다.");
  };

  const kpi = useMemo(() => {
    const count = filteredSubmissions.length;
    if (count === 0) {
      return { count: 0, avgScore: 0, passedCount: 0, retestCount: 0 };
    }
    const avgScore =
      filteredSubmissions.reduce((acc, s) => acc + Number(s.score || 0), 0) / count;
    const passedCount = filteredSubmissions.filter((s) => s.passed).length;
    return {
      count,
      avgScore: Number(avgScore.toFixed(1)),
      passedCount,
      retestCount: count - passedCount,
    };
  }, [filteredSubmissions]);

  // Question-number wrong frequency TOP ranking
  const topWrongNumbers = useMemo(() => {
    if (filteredSubmissions.length === 0) return [];
    const map = new Map<
      number,
      { num: number; wrongCount: number; students: Array<{ name: string; className: string }> }
    >();
    for (const sub of filteredSubmissions) {
      for (const num of sub.wrong_numbers || []) {
        const entry = map.get(num) || { num, wrongCount: 0, students: [] };
        entry.wrongCount += 1;
        entry.students.push({ name: sub.student_name, className: sub.class_name });
        map.set(num, entry);
      }
    }
    const total = filteredSubmissions.length;
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        wrongRate: Number(((item.wrongCount / total) * 100).toFixed(1)),
        wordInfo: activeSession?.word_map?.[String(item.num)] || null,
      }))
      .sort((a, b) => b.wrongCount - a.wrongCount || a.num - b.num);
  }, [filteredSubmissions, activeSession]);

  const handleCopyUrl = async () => {
    if (!qrUrl) return;
    await navigator.clipboard.writeText(qrUrl);
    toast.success("단어 오답 QR 링크를 복사했습니다.");
  };

  const handleDownloadQrPng = () => {
    if (!qrCanvasRef.current || !activeSession) return;
    const url = qrCanvasRef.current.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `WK_단어오답QR_${activeSession.title.replace(/\s+/g, "_")}.png`;
    a.click();
  };

  return (
    <div className="px-5 sm:px-8 py-6 space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#111113]">
        <div>
          <p className="text-[11px] font-bold tracking-[0.08em] text-[#71717A] uppercase">
            NO-LOGIN VOCAB WRONG-NUMBER QR
          </p>
          <h2 className="text-[20px] font-black text-[#111113] tracking-tight">
            단어 오답 QR · 틀린 번호 실시간 집계
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-1.5 bg-[#111113] text-white hover:opacity-85 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            새 단어 QR 만들기
          </button>
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 border transition-colors cursor-pointer ${
              autoRefresh
                ? "bg-[#EDF5F1] text-[#166534] border-[#86EFAC]"
                : "bg-white text-[#52525B] border-[#D4D4D8] hover:border-[#111113]"
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${autoRefresh ? "animate-pulse" : ""}`} />
            {autoRefresh ? "10초 자동갱신 ON" : "자동갱신 OFF"}
          </button>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 bg-white text-[#111113] border border-[#D4D4D8] hover:border-[#111113] cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            {showQr ? "QR 숨기기" : "QR 보기"}
          </button>
          <button
            type="button"
            onClick={() => fetchData(selectedSessionId)}
            className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 bg-white text-[#111113] border border-[#D4D4D8] hover:border-[#111113] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            새로고침
          </button>
        </div>
      </div>

      {/* Create New Vocab QR Session Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateSession}
          className="p-5 bg-[#FAFAFB] border border-[#111113] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-black text-[#111113]">
              새 단어 오답 QR 세션 만들기
            </h3>
            {sessions.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-[12px] text-[#71717A] hover:text-[#111113] cursor-pointer"
              >
                닫기
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 space-y-1">
              <label className="text-[11px] font-black text-[#3F3F46] block">
                단어시험 제목 *
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="예: 워마 수능2000 Day 01~03"
                className="w-full border border-[#D4D4D8] bg-white px-3 py-2 text-[13px] font-semibold focus:border-[#111113] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2 space-y-1">
              <label className="text-[11px] font-black text-[#3F3F46] block">대상 반</label>
              <select
                value={newClass}
                onChange={(e) => setNewClass(e.target.value)}
                className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-[13px] font-semibold"
              >
                {CLASS_FILTERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 space-y-1">
              <label className="text-[11px] font-black text-[#3F3F46] block">시험 날짜</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-[13px] tabular-nums"
              />
            </div>

            <div className="md:col-span-2 space-y-1">
              <label className="text-[11px] font-black text-[#3F3F46] block">통과 기준(점)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={newPassScore}
                onChange={(e) => setNewPassScore(Number(e.target.value) || 90)}
                className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-[13px] font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-[#3F3F46] block">
              총 문항 수 (학생 번호판 범위: 1 ~ {newTotal}번)
            </label>
            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_TOTALS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNewTotal(n)}
                  className={`px-3 py-1.5 text-[12px] font-bold border tabular-nums cursor-pointer ${
                    newTotal === n
                      ? "bg-[#111113] text-white border-[#111113]"
                      : "bg-white text-[#3F3F46] border-[#D4D4D8] hover:border-[#111113]"
                  }`}
                >
                  {n}문항
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={300}
                value={newTotal}
                onChange={(e) => setNewTotal(Math.max(1, Math.min(300, Number(e.target.value) || 50)))}
                className="w-20 border border-[#D4D4D8] bg-white px-2.5 py-1.5 text-[12.5px] font-bold text-center tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#71717A] block">
              단어 목록 붙여넣기 (선택사항 — 비워두어도 번호만 바로 기록 가능 · 넣으면 오답 영단어+뜻 자동 표시)
            </label>
            <textarea
              rows={3}
              value={newWordText}
              onChange={(e) => setNewWordText(e.target.value)}
              placeholder={`예시 (선택 입력):\n1. abandon 버리다, 포기하다\n2. abstract 추상적인`}
              className="w-full border border-[#D4D4D8] bg-white p-2.5 text-[12px] focus:border-[#111113] focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 bg-[#111113] text-white text-[13px] font-black hover:opacity-85 disabled:opacity-50 cursor-pointer"
            >
              {creating ? "생성 중..." : "단어 오답 QR 바로 생성"}
            </button>
          </div>
        </form>
      )}

      {/* Session Tabs */}
      {sessions.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {sessions.map((sess) => {
            const active = sess.id === activeSession?.id;
            return (
              <button
                key={sess.id}
                type="button"
                onClick={() => handleSelectSession(sess.id)}
                className={`px-3.5 py-2 text-left border shrink-0 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#111113] text-white border-[#111113]"
                    : "bg-white text-[#111113] border-[#E4E4E7] hover:border-[#111113]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-[12.5px] font-black">{sess.title}</span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 tabular-nums ${
                      active ? "bg-white/15 text-white" : "bg-[#F4F4F5] text-[#52525B]"
                    }`}
                  >
                    {sess.total_questions}문항
                  </span>
                  {!sess.is_active && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 bg-[#FCF2F1] text-[#DC2626]">
                      마감
                    </span>
                  )}
                </div>
                <p className={`text-[10.5px] mt-0.5 tabular-nums ${active ? "text-white/70" : "text-[#71717A]"}`}>
                  {sess.test_date} · {sess.class_name}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Active Session QR & Analytics */}
      {activeSession && (
        <>
          {showQr && (
            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 p-5 bg-[#FAFAFB] border border-[#E4E4E7]">
              <div className="flex flex-col items-center justify-center bg-white border border-[#111113] p-3">
                <canvas ref={qrCanvasRef} />
              </div>
              <div className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-black tracking-wider uppercase text-[#71717A]">
                      학생 스캔용 단어 오답 입력 QR
                    </span>
                    <span
                      className={`text-[10.5px] font-bold px-2 py-0.5 ${
                        activeSession.is_active
                          ? "bg-[#EDF5F1] text-[#166534]"
                          : "bg-[#FCF2F1] text-[#DC2626]"
                      }`}
                    >
                      {activeSession.is_active ? "접수 중" : "접수 마감"}
                    </span>
                  </div>
                  <p className="text-[15px] font-black text-[#111113] mt-1 break-all">
                    {qrUrl}
                  </p>
                  <p className="text-[13px] text-[#52525B] mt-2 leading-relaxed">
                    채점받은 단어 시험지에서 <strong>틀린 번호만 터치하거나 쉼표로 입력</strong>하면{" "}
                    <strong>100점 환산 점수 · 재시험 대상({activeSession.pass_score}점 미만) · 최다 오답 번호</strong>가 실시간 집계됩니다.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-[#111113] text-white hover:opacity-85 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    링크 복사
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadQrPng}
                    className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-white text-[#111113] border border-[#111113] hover:bg-[#F4F5F7] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    QR PNG 저장
                  </button>
                  <a
                    href={qrUrl || "/vocab-check"}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-white text-[#52525B] border border-[#D4D4D8] hover:border-[#111113] hover:text-[#111113]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    학생 화면 미리보기
                  </a>
                  <button
                    type="button"
                    disabled={syncing || submissions.length === 0}
                    onClick={handleSyncToClinic}
                    className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 bg-[#EDF5F1] text-[#166534] border border-[#86EFAC] hover:opacity-85 disabled:opacity-40 cursor-pointer"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    {syncing ? "반영 중..." : "클리닉·피드백에 점수 일괄 반영"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(activeSession)}
                    className="inline-flex items-center gap-1 text-[12px] font-bold px-3 py-2 bg-white text-[#71717A] border border-[#E4E4E7] hover:border-[#111113] cursor-pointer"
                  >
                    {activeSession.is_active ? "접수 마감" : "다시 열기"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSession(activeSession)}
                    className="inline-flex items-center gap-1 text-[12px] font-bold px-2.5 py-2 bg-white text-[#A1A1AA] border border-[#E4E4E7] hover:text-[#DC2626] hover:border-[#DC2626] cursor-pointer"
                    title="세션 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Filter + KPI Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {CLASS_FILTERS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setClassFilter(c)}
                  className={`px-3 py-1 text-[12px] font-bold border transition-colors cursor-pointer ${
                    classFilter === c
                      ? "bg-[#111113] text-white border-[#111113]"
                      : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-4 text-[12px] tabular-nums flex-wrap">
              <span>
                제출{" "}
                <strong className="text-[15px] font-black ml-1">
                  {rosterStatus.totalExpected > 0
                    ? `${rosterStatus.submittedRosterCount} / ${rosterStatus.totalExpected}명`
                    : `${kpi.count}명`}
                </strong>
              </span>
              {rosterStatus.totalExpected > 0 && (
                <>
                  <span className="text-[#D4D4D8]">|</span>
                  {rosterStatus.missingStudents.length > 0 ? (
                    <span className="text-[#DC2626] font-bold">
                      미제출{" "}
                      <strong className="text-[15px] font-black ml-1">
                        {rosterStatus.missingStudents.length}명
                      </strong>
                    </span>
                  ) : (
                    <span className="text-[#166534] font-black">전원 제출 완료!</span>
                  )}
                </>
              )}
              <span className="text-[#D4D4D8]">|</span>
              <span>
                평균 <strong className="text-[15px] font-black ml-1">{kpi.avgScore}점</strong>
              </span>
              <span className="text-[#D4D4D8]">|</span>
              <span className="text-[#166534] font-bold">
                1차 통과 <strong className="text-[14px] font-black ml-1">{kpi.passedCount}명</strong>
              </span>
              <span className="text-[#D4D4D8]">|</span>
              <span className="text-[#DC2626] font-bold">
                재시 대상 <strong className="text-[14px] font-black ml-1">{kpi.retestCount}명</strong>
              </span>
            </div>
          </div>

          {/* Vocab QR Non-Submitters Card */}
          {rosterStatus.totalExpected > 0 && (
            rosterStatus.missingStudents.length > 0 ? (
              <div className="p-4 bg-[#FCF2F1] border border-[#FECACA] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                    <h3 className="text-[14px] font-black text-[#991B1B]">
                      단어 오답 QR 미제출자 ({rosterStatus.missingStudents.length}명 / 대상{" "}
                      {rosterStatus.totalExpected}명)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyMissingReminder}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#991B1B] text-white text-[11.5px] font-bold hover:opacity-90 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    미제출자 안내 복사
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {rosterStatus.missingStudents.map((stu) => (
                    <span
                      key={stu.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#FECACA] text-[#991B1B] text-[12px] font-bold"
                    >
                      {rosterStatus.showClassBadge && (
                        <span className="text-[10.5px] font-black text-[#DC2626] bg-[#FCF2F1] px-1">
                          {stu.className}
                        </span>
                      )}
                      {stu.name}
                    </span>
                  ))}
                </div>

                {rosterStatus.preEnrollmentExcluded.length > 0 && (
                  <p className="text-[11px] text-[#7F1D1D]/80">
                    첫 등원 전 자동 제외 ({rosterStatus.preEnrollmentExcluded.length}명):{" "}
                    {rosterStatus.preEnrollmentExcluded
                      .map((p) => `${p.name}(${p.firstDayLabel})`)
                      .join(", ")}
                  </p>
                )}
              </div>
            ) : (
              <div className="px-4 py-3 bg-[#EDF5F1] border border-[#86EFAC] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#166534] text-[13px] font-black">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  대상 학생 {rosterStatus.totalExpected}명 전원 단어 QR 제출 완료!
                </div>
                {rosterStatus.preEnrollmentExcluded.length > 0 && (
                  <span className="text-[11px] text-[#166534]/80 font-semibold">
                    첫 등원 전 제외: {rosterStatus.preEnrollmentExcluded.map((p) => p.name).join(", ")}
                  </span>
                )}
              </div>
            )
          )}

          {/* Section 1: Top Missed Word Numbers */}
          <section className="space-y-3">
            <div className="pb-2 border-b-[1.5px] border-[#111113] flex items-baseline justify-between">
              <h3 className="text-[15px] font-black text-[#111113]">
                1. 최다 오답 문항 번호 TOP ({topWrongNumbers.length}개 문항에서 오답 발생)
              </h3>
              <span className="text-[11px] font-bold text-[#71717A]">
                많이 틀린 번호부터 정렬
              </span>
            </div>

            {topWrongNumbers.length === 0 ? (
              <div className="py-10 text-center text-[13px] text-[#71717A] border border-[#E4E4E7] bg-[#FAFAFB]">
                아직 기록된 오답 번호가 없습니다.
              </div>
            ) : (
              <div className="divide-y divide-[#E4E4E7] border-b border-[#E4E4E7]">
                {topWrongNumbers.slice(0, 20).map((item, idx) => (
                  <div
                    key={item.num}
                    className="py-3 px-2 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FAFAFB]"
                  >
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <span
                        className={`w-12 text-center text-[10.5px] font-black py-0.5 tabular-nums ${
                          idx === 0
                            ? "bg-[#DC2626] text-white"
                            : idx < 3
                            ? "bg-[#111113] text-white"
                            : "bg-[#F4F4F5] text-[#52525B]"
                        }`}
                      >
                        TOP {idx + 1}
                      </span>
                      <span className="text-[16px] font-black tabular-nums text-[#111113]">
                        {String(item.num).padStart(2, "0")}번
                      </span>
                      {item.wordInfo && (
                        <span className="text-[12.5px] text-[#3F3F46]">
                          <strong className="text-[#111113]">{item.wordInfo.word}</strong>{" "}
                          <span className="text-[#71717A]">{item.wordInfo.meaning}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-[12px] font-black text-[#DC2626] tabular-nums">
                        오답률 {item.wrongRate}% ({item.wrongCount}/{filteredSubmissions.length}명)
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {item.students.map((st, si) => (
                          <span
                            key={`${st.name}-${si}`}
                            className="px-2 py-0.5 bg-[#FCF2F1] border border-[#FECACA] text-[#B91C1C] text-[11px] font-bold"
                          >
                            {st.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 2: Student Wrong Numbers Table */}
          <section className="space-y-3">
            <div className="pb-2 border-b-[1.5px] border-[#111113] flex items-baseline justify-between">
              <h3 className="text-[15px] font-black text-[#111113]">
                2. 학생별 단어 오답 번호 &amp; 점수 ({filteredSubmissions.length}명)
              </h3>
              <span className="text-[11px] font-bold text-[#71717A]">
                동일 학생 재제출 시 자동 업데이트
              </span>
            </div>

            {filteredSubmissions.length === 0 ? (
              <div className="py-12 text-center text-[13px] text-[#71717A] border border-[#E4E4E7] bg-[#FAFAFB]">
                아직 제출된 단어 오답이 없습니다. 위 QR 코드를 학생들에게 공유해 주세요.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12.5px] tabular-nums">
                  <thead>
                    <tr className="border-b border-[#111113] text-[11px] font-black text-[#52525B]">
                      <th className="py-2.5 px-2">학생</th>
                      <th className="py-2.5 px-2 text-center">오답/총문항</th>
                      <th className="py-2.5 px-2 text-center">환산 점수</th>
                      <th className="py-2.5 px-2 text-center">판정</th>
                      <th className="py-2.5 px-2">틀린 문항 번호</th>
                      <th className="py-2.5 px-2 text-right">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]">
                    {filteredSubmissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[#FAFAFB]">
                        <td className="py-3 px-2 whitespace-nowrap">
                          <div className="font-black text-[#111113]">
                            {sub.student_name}{" "}
                            <span className="text-[11px] font-bold text-[#71717A]">
                              {sub.class_name}
                            </span>
                          </div>
                          <div className="text-[10.5px] text-[#A1A1AA]">
                            {new Date(sub.submitted_at).toLocaleTimeString("ko-KR", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-center font-bold whitespace-nowrap">
                          {sub.wrong_count} / {sub.total_questions}
                        </td>
                        <td className="py-3 px-2 text-center text-[14px] font-black whitespace-nowrap">
                          {sub.score}점
                        </td>
                        <td className="py-3 px-2 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-black ${
                              sub.passed
                                ? "bg-[#EDF5F1] text-[#166534]"
                                : "bg-[#FCF2F1] text-[#DC2626]"
                            }`}
                          >
                            {sub.passed && <CheckCircle2 className="w-3 h-3" />}
                            {sub.passed ? "1차 통과" : "재시 대상"}
                          </span>
                        </td>
                        <td className="py-3 px-2">
                          {sub.wrong_numbers.length === 0 ? (
                            <span className="text-[11.5px] font-bold text-[#166534]">
                              전 문항 정답 (100점)
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {sub.wrong_numbers.map((num) => {
                                const w = activeSession.word_map?.[String(num)];
                                return (
                                  <span
                                    key={num}
                                    title={w ? `${w.word} (${w.meaning})` : undefined}
                                    className="px-1.5 py-0.5 bg-[#FCF2F1] border border-[#FECACA] text-[#B91C1C] text-[11px] font-bold"
                                  >
                                    {String(num).padStart(2, "0")}번
                                    {w ? ` ${w.word}` : ""}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleDeleteSubmission(sub)}
                            className="p-1.5 border border-[#E4E4E7] text-[#A1A1AA] hover:text-[#DC2626] hover:border-[#DC2626] cursor-pointer"
                            title="삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
