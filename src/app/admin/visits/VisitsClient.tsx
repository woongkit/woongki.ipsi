"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Search,
  Users,
  Activity,
  Clock,
  AlertCircle,
  Eye,
  Calendar,
  Layers,
  ChevronRight,
  X,
  ExternalLink,
  ShieldAlert,
  Smartphone,
  Monitor,
} from "lucide-react";

export interface StudentVisitSummary {
  studentId: string;
  studentName: string;
  studentCode: string;
  className: string | null;
  nickname: string | null;
  lastVisitAt: string | null;
  lastPath: string | null;
  lastPageTitle: string | null;
  visitCount: number;
  visits: Array<{
    id: string;
    path: string;
    pageTitle: string | null;
    ipAddress: string | null;
    userAgent: string | null;
    visitedAt: string;
  }>;
}

export interface VisitLogItem {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  className: string | null;
  path: string;
  pageTitle: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  visitedAt: string;
}

interface Props {
  studentsData: StudentVisitSummary[];
  recentLogs: VisitLogItem[];
  tableExists: boolean;
}

function timeAgo(dateString: string | null): { text: string; status: "now" | "today" | "recent" | "old" | "never" } {
  if (!dateString) return { text: "미접속", status: "never" };

  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return { text: "방금 전", status: "now" };
  if (diffMin < 60) return { text: `${diffMin}분 전`, status: diffMin <= 10 ? "now" : "today" };
  if (diffHour < 24 && date.getDate() === now.getDate()) {
    return { text: `${diffHour}시간 전`, status: "today" };
  }
  if (diffDay === 1) return { text: "어제", status: "recent" };
  if (diffDay < 7) return { text: `${diffDay}일 전`, status: "recent" };
  return { text: `${diffDay}일 전`, status: "old" };
}

function formatDate(dateString: string): string {
  const d = new Date(dateString);
  return d.toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function isMobileUserAgent(ua: string | null): boolean {
  if (!ua) return false;
  return /Mobile|Android|iPhone|iPad/i.test(ua);
}

export function VisitsClient({ studentsData, recentLogs, tableExists }: Props) {
  const [activeTab, setActiveTab] = useState<"students" | "stream">("students");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "today" | "recent" | "old" | "never">("all");
  const [selectedStudent, setSelectedStudent] = useState<StudentVisitSummary | null>(null);

  // 고유 반 목록 추출
  const classList = useMemo(() => {
    const set = new Set<string>();
    studentsData.forEach((s) => {
      if (s.className) set.add(s.className);
    });
    return Array.from(set).sort();
  }, [studentsData]);

  // 통계 계산
  const stats = useMemo(() => {
    let todayCount = 0;
    let recent3DaysCount = 0;
    let oldOrNeverCount = 0;
    let totalLogsCount = recentLogs.length;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const threeDaysAgo = now.getTime() - 3 * 24 * 60 * 60 * 1000;
    const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    studentsData.forEach((s) => {
      if (!s.lastVisitAt) {
        oldOrNeverCount++;
        return;
      }
      const t = new Date(s.lastVisitAt).getTime();
      if (t >= todayStart) todayCount++;
      if (t >= threeDaysAgo) recent3DaysCount++;
      if (t < sevenDaysAgo) oldOrNeverCount++;
    });

    return {
      totalStudents: studentsData.length,
      todayCount,
      recent3DaysCount,
      oldOrNeverCount,
      totalLogsCount,
    };
  }, [studentsData, recentLogs]);

  // 학생 필터링
  const filteredStudents = useMemo(() => {
    return studentsData.filter((s) => {
      // 반 필터
      if (selectedClass !== "all" && s.className !== selectedClass) return false;

      // 검색어 필터 (이름, 닉네임, 학번)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = s.studentName.toLowerCase().includes(q);
        const matchNick = s.nickname ? s.nickname.toLowerCase().includes(q) : false;
        const matchCode = s.studentCode.toLowerCase().includes(q);
        if (!matchName && !matchNick && !matchCode) return false;
      }

      // 상태 필터
      if (statusFilter !== "all") {
        const { status } = timeAgo(s.lastVisitAt);
        if (statusFilter === "today" && status !== "now" && status !== "today") return false;
        if (statusFilter === "recent" && status !== "recent") return false;
        if (statusFilter === "old" && status !== "old") return false;
        if (statusFilter === "never" && status !== "never") return false;
      }

      return true;
    });
  }, [studentsData, selectedClass, searchQuery, statusFilter]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500/20">
      {/* ── Header ── */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-white/90 border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>학생 방문 & 활동 추적</span>
                <span className="font-mono text-[10px] font-bold text-emerald-700 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  LIVE
                </span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="text-[12px] font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl px-3.5 py-1.5 transition-all shadow-sm"
            >
              새로고침
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* DB 안내 경고 (테이블 미생성 시) */}
        {!tableExists && (
          <div className="border border-amber-300 bg-amber-50 rounded-2xl p-5 flex items-start gap-4">
            <ShieldAlert className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1 text-[13px]">
              <p className="font-bold text-amber-900">
                Supabase에 <code className="font-mono bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded text-amber-800">student_visits</code> 테이블이 생성되지 않았습니다.
              </p>
              <p className="text-amber-800/90 leading-relaxed font-medium">
                루트 폴더의 <code className="font-mono text-slate-800 bg-white/80 px-1.5 py-0.5 rounded border border-amber-200">supabase_visits.sql</code> 파일을 Supabase 대시보드 SQL Editor에 실행하시면 실시간 방문 기록이 수집되기 시작합니다.
              </p>
            </div>
          </div>
        )}

        {/* ── 4대 핵심 지표 (Bento Stats) ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-600">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider">오늘 접속 학생</span>
              <Activity className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-slate-900 font-mono">{stats.todayCount}</span>
              <span className="text-xs font-bold text-slate-500">/ {stats.totalStudents}명</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-600">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider">최근 3일 활성</span>
              <Clock className="w-4 h-4 text-cyan-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-cyan-700 font-mono">{stats.recent3DaysCount}</span>
              <span className="text-xs font-bold text-slate-500">명</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-600">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider">7일 이상 미접속</span>
              <AlertCircle className="w-4 h-4 text-rose-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-rose-700 font-mono">{stats.oldOrNeverCount}</span>
              <span className="text-xs font-bold text-slate-500">명</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between text-slate-600">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider">기록된 최근 로그</span>
              <Layers className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-indigo-700 font-mono">{stats.totalLogsCount}</span>
              <span className="text-xs font-bold text-slate-500">건</span>
            </div>
          </div>
        </div>

        {/* ── 탭 전환 및 필터 바 ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Tab buttons */}
          <div className="flex items-center bg-slate-200/80 p-1 rounded-xl w-fit">
            <button
              onClick={() => setActiveTab("students")}
              className={`px-4 py-2 rounded-lg text-[13px] font-bold transition-all ${
                activeTab === "students"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              학생별 현황 ({filteredStudents.length}명)
            </button>
            <button
              onClick={() => setActiveTab("stream")}
              className={`px-4 py-2 rounded-lg text-[13px] font-bold transition-all ${
                activeTab === "stream"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              실시간 활동 스트림 ({recentLogs.length}건)
            </button>
          </div>

          {/* Search and Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Search Input */}
            <div className="relative min-w-[200px]">
              <input
                type="text"
                placeholder="학생 이름 / 코드 검색..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 pl-9 text-[13px] text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all font-sans shadow-sm"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>

            {/* Class filter */}
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-[13px] font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-sm"
            >
              <option value="all">전체 반</option>
              {classList.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>

            {/* Status filter */}
            {activeTab === "students" && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-[13px] font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-sm"
              >
                <option value="all">접속 상태 전체</option>
                <option value="today">오늘 접속</option>
                <option value="recent">최근 7일 접속</option>
                <option value="old">7일 이상 미접속</option>
                <option value="never">한 번도 안 옴</option>
              </select>
            )}
          </div>
        </div>

        {/* ── 탭 1: 학생별 접속 현황 테이블 ── */}
        {activeTab === "students" && (
          <div className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100/70 text-slate-700 font-bold text-[12px]">
                    <th className="py-3.5 px-6">학생 정보</th>
                    <th className="py-3.5 px-4">반</th>
                    <th className="py-3.5 px-4">마지막 접속</th>
                    <th className="py-3.5 px-4">최근 열람 페이지</th>
                    <th className="py-3.5 px-4 text-center">총 방문</th>
                    <th className="py-3.5 px-6 text-right">활동 로그</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500 font-bold">
                        조건에 맞는 학생이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const { text: timeText, status } = timeAgo(s.lastVisitAt);

                      return (
                        <tr
                          key={s.studentId}
                          className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                          onClick={() => setSelectedStudent(s)}
                        >
                          {/* Name & Nickname */}
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center font-bold text-indigo-700 text-[12px] flex-shrink-0">
                                {s.studentName[0]}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900 tracking-tight">{s.studentName}</span>
                                  {s.nickname && (
                                    <span className="text-[11px] text-purple-700 bg-purple-50 border border-purple-200 px-1.5 py-0.5 rounded font-bold">
                                      {s.nickname}
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono text-[11px] text-slate-500 font-medium">{s.studentCode}</span>
                              </div>
                            </div>
                          </td>

                          {/* Class */}
                          <td className="py-4 px-4 font-mono">
                            {s.className ? (
                              <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-[11px] font-bold text-slate-700">
                                {s.className}
                              </span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>

                          {/* Last Visit Time */}
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                  status === "now"
                                    ? "bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse"
                                    : status === "today"
                                    ? "bg-emerald-600"
                                    : status === "recent"
                                    ? "bg-cyan-600"
                                    : status === "old"
                                    ? "bg-amber-500"
                                    : "bg-slate-300"
                                }`}
                              />
                              <div>
                                <span className="font-mono font-bold text-slate-900 text-[12px]">{timeText}</span>
                                {s.lastVisitAt && (
                                  <p className="font-mono text-[10px] text-slate-500 mt-0.5 font-medium">
                                    {formatDate(s.lastVisitAt)}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Last Visited Page */}
                          <td className="py-4 px-4">
                            {s.lastPageTitle ? (
                              <div className="space-y-0.5">
                                <span className="font-bold text-slate-900 text-[13px]">
                                  {s.lastPageTitle}
                                </span>
                                <p className="font-mono text-[11px] text-slate-500 truncate max-w-[200px] font-medium">
                                  {s.lastPath}
                                </p>
                              </div>
                            ) : (
                              <span className="text-slate-400 font-mono text-[12px]">-</span>
                            )}
                          </td>

                          {/* Total Visits */}
                          <td className="py-4 px-4 text-center">
                            <span className="font-mono font-bold text-slate-800 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg text-[12px]">
                              {s.visitCount}회
                            </span>
                          </td>

                          {/* Detail Action */}
                          <td className="py-4 px-6 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedStudent(s);
                              }}
                              className="inline-flex items-center gap-1.5 text-[12px] font-bold text-indigo-700 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl px-3 py-1.5 transition-all"
                            >
                              <span>타임라인</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── 탭 2: 실시간 활동 스트림 ── */}
        {activeTab === "stream" && (
          <div className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
            <div className="p-4 border-b border-slate-200 bg-slate-100/70 flex items-center justify-between">
              <p className="font-bold text-slate-700 text-xs uppercase tracking-wider">
                최근 1,000건의 실시간 접속 로그
              </p>
              <span className="font-mono text-[11px] text-slate-500 font-semibold">최신순 정렬</span>
            </div>

            <div className="divide-y divide-slate-100">
              {recentLogs.length === 0 ? (
                <div className="py-16 text-center text-slate-500 font-bold">
                  아직 기록된 실시간 로그가 없습니다.
                </div>
              ) : (
                recentLogs.map((log) => {
                  const isMobile = isMobileUserAgent(log.userAgent);

                  return (
                    <div
                      key={log.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                    >
                      {/* Left: Student info + Page */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center font-bold text-indigo-700 text-[12px] flex-shrink-0">
                          {log.studentName[0]}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-[14px]">{log.studentName}</span>
                            {log.className && (
                              <span className="font-mono text-[10px] text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded font-bold">
                                {log.className}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13px] font-bold text-indigo-700">
                              {log.pageTitle || log.path}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 truncate max-w-[200px] font-medium">
                              {log.path}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Device & Timestamp */}
                      <div className="flex items-center gap-4 flex-shrink-0 text-right font-mono text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          {isMobile ? <Smartphone className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                          {isMobile ? "Mobile" : "PC"}
                        </span>
                        <span className="text-slate-900 font-bold">
                          {formatDate(log.visitedAt)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>

      {/* ── 상세 활동 타임라인 모달 ── */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-800 font-black text-[16px]">
                  {selectedStudent.studentName[0]}
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <span>{selectedStudent.studentName}</span>
                    {selectedStudent.nickname && (
                      <span className="text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded text-[12px] font-bold">
                        {selectedStudent.nickname}
                      </span>
                    )}
                    {selectedStudent.className && (
                      <span className="font-mono text-[11px] text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-bold">
                        {selectedStudent.className}
                      </span>
                    )}
                  </h3>
                  <p className="font-mono text-[11px] text-slate-500 font-medium mt-0.5">
                    학번: {selectedStudent.studentCode} · 총 {selectedStudent.visitCount}회 방문
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedStudent(null)}
                className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Timeline Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <p className="font-bold text-slate-700 text-xs uppercase tracking-wider">
                ACTIVITY TIMELINE / 상세 방문 기록 ({selectedStudent.visits.length}건)
              </p>

              {selectedStudent.visits.length === 0 ? (
                <div className="py-12 text-center text-slate-500 font-bold">
                  기록된 활동 로그가 없습니다.
                </div>
              ) : (
                <div className="relative pl-6 border-l-2 border-slate-200 space-y-4 my-2">
                  {selectedStudent.visits.map((v, idx) => {
                    const isMobile = isMobileUserAgent(v.userAgent);

                    return (
                      <div key={v.id || idx} className="relative group">
                        {/* Timeline Dot */}
                        <div className="absolute -left-[31px] top-1.5 w-3 h-3 rounded-full bg-indigo-600 border-2 border-white shadow-sm" />

                        <div className="bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-xl p-4 transition-colors space-y-1.5 shadow-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 text-[14px]">
                              {v.pageTitle || v.path}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-indigo-700">
                              {formatDate(v.visitedAt)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-500">
                            <span className="truncate font-medium">{v.path}</span>
                            <span className="inline-flex items-center gap-1 text-slate-500 flex-shrink-0 font-medium">
                              {isMobile ? <Smartphone className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                              {isMobile ? "모바일" : "PC"}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex justify-end">
              <button
                onClick={() => setSelectedStudent(null)}
                className="px-4 py-2 rounded-xl text-[13px] font-bold bg-slate-200 hover:bg-slate-300 text-slate-800 transition-colors shadow-sm"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
