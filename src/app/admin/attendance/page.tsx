"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { CalendarCheck, ArrowLeft, CheckCheck } from "lucide-react";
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
  ATTENDANCE_META,
  AttendanceStatus,
  DailyRecord,
  getMonthlyAttendanceCount,
  getStudentDateStatus,
  WkStudentRow,
} from "@/lib/wk-ops";

const STATUS_BUTTONS: AttendanceStatus[] = ["present", "late", "absent", "early_leave"];

export default function AdminAttendancePage() {
  const supabase = createClient();
  const [students, setStudents] = useState<WkStudentRow[]>([]);
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClass, setSelectedClass] = useState("today");
  const [recordDate, setRecordDate] = useState(() => getLocalTodayIso());
  const [weekLabel, setWeekLabel] = useState(() => getWeekLabelForDate(getLocalTodayIso()));
  const [search, setSearch] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const dayInfo = useMemo(() => getClassesForDate(recordDate), [recordDate]);
  const yearMonth = recordDate.slice(0, 7);
  const monthNum = Number(yearMonth.split("-")[1] || 12);

  useEffect(() => {
    async function load() {
      const [{ data: stuData }, recRes] = await Promise.all([
        supabase.from("students").select("*").order("class_name", { ascending: true }),
        fetch("/api/admin/daily-records"),
      ]);
      setStudents((stuData as WkStudentRow[]) || []);
      if (recRes.ok) {
        const j = await recRes.json();
        setRecords(j.records || []);
      }
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { filtered, preEnrollmentCount } = useMemo(() => {
    const active: WkStudentRow[] = [];
    let preCount = 0;
    for (const s of students) {
      const cls = normalizeClassName(s.class_name);
      if (selectedClass === "today") {
        if (dayInfo.classIds.length > 0 && !dayInfo.classIds.includes(cls)) continue;
      } else if (selectedClass !== "all" && cls !== selectedClass) {
        continue;
      }
      if (search.trim() && !s.name.includes(search.trim())) continue;

      const hasRecord = records.some(
        (r) => r.student_id === s.id && r.record_date === recordDate
      );
      if (getStudentDateStatus(s, recordDate).status === "before_start" && !hasRecord) {
        preCount += 1;
        continue;
      }
      active.push(s);
    }
    return { filtered: active, preEnrollmentCount: preCount };
  }, [students, selectedClass, search, dayInfo, recordDate, records]);

  function getTodayRecord(studentId: string): DailyRecord | undefined {
    return records.find((r) => r.student_id === studentId && r.record_date === recordDate);
  }

  async function clearStatus(stu: WkStudentRow) {
    setSavingId(stu.id);
    try {
      const res = await fetch(
        `/api/admin/daily-records?student_id=${encodeURIComponent(stu.id)}&record_date=${encodeURIComponent(recordDate)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "체크 해제 실패");
        return;
      }
      setRecords((prev) =>
        prev.filter((r) => !(r.student_id === stu.id && r.record_date === recordDate))
      );
      toast.success(`${stu.name} · 출결 체크 해제`);
    } finally {
      setSavingId(null);
    }
  }

  async function markStatus(stu: WkStudentRow, status: AttendanceStatus) {
    if (getTodayRecord(stu.id)?.attendance === status) {
      await clearStatus(stu);
      return;
    }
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
          attendance: status,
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
      toast.success(`${stu.name} · ${ATTENDANCE_META[status].label}`);
    } finally {
      setSavingId(null);
    }
  }

  async function markAllPresent() {
    for (const stu of filtered) {
      if (getTodayRecord(stu.id)?.attendance === "present") continue;
      await markStatus(stu, "present");
    }
    toast.success(`${filtered.length}명 일괄 출석 완료`);
  }

  const summary = useMemo(() => {
    const c = { present: 0, late: 0, absent: 0, early_leave: 0, unset: 0 };
    for (const s of filtered) {
      const r = getTodayRecord(s.id);
      if (!r) c.unset += 1;
      else c[r.attendance] += 1;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, records, recordDate]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CalendarCheck className="w-5 h-5 text-indigo-600" />
            <div>
              <h1 className="text-lg font-black text-slate-900">출결 관리</h1>
              <p className="text-xs text-slate-500">버튼 1클릭 즉시 저장 · 당월 누적 출석 회차 자동 집계</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/admin/clinic">
              <Button variant="outline" size="sm" className="text-xs">
                단어·클리닉 →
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

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        {/* Controls */}
        <Card className="bg-white border-slate-200 rounded-2xl">
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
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
                    {c.id} ({c.label}){dayInfo.classIds.includes(c.id) ? " · 오늘 수업" : ""}
                  </option>
                ))}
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
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="이름 검색"
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs w-28 bg-white"
              />
            </div>

            <Button
              onClick={markAllPresent}
              size="sm"
              className="bg-slate-900 hover:bg-slate-800 text-white gap-1.5 rounded-lg text-xs"
            >
              <CheckCheck className="w-3.5 h-3.5" /> 표시 인원 전원 출석
            </Button>
          </CardContent>
        </Card>

        {/* Live Summary */}
        <div className="flex flex-wrap items-center gap-5 px-1 text-xs font-semibold text-slate-600 tabular-nums">
          <span>출석 <strong className="text-slate-900 ml-1">{summary.present}명</strong></span>
          <span>지각 <strong className="text-amber-600 ml-1">{summary.late}명</strong></span>
          <span>결석 <strong className="text-rose-600 ml-1">{summary.absent}명</strong></span>
          <span>조퇴 <strong className="text-blue-600 ml-1">{summary.early_leave}명</strong></span>
          {summary.unset > 0 && <span className="text-slate-400">미체크 {summary.unset}명</span>}
          {preEnrollmentCount > 0 && (
            <span className="text-indigo-600">첫 등원 전 {preEnrollmentCount}명 자동 제외</span>
          )}
        </div>

        {/* Attendance List */}
        <Card className="bg-white border-slate-200 rounded-2xl overflow-hidden">
          <CardContent className="p-0 divide-y divide-slate-100">
            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">불러오는 중...</div>
            ) : filtered.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                등록된 학생이 없습니다. 먼저 [등록 · 연락처]에서 학생을 등록해 주세요.
              </div>
            ) : (
              filtered.map((stu) => {
                const cls = normalizeClassName(stu.class_name);
                const rec = getTodayRecord(stu.id);
                const m = getMonthlyAttendanceCount(stu.id, records, yearMonth);
                return (
                  <div
                    key={stu.id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                        {cls}
                      </span>
                      <span className="text-sm font-bold text-slate-900">{stu.name}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold tabular-nums">
                        {monthNum}월 출석 {m.attended}회{m.total > 0 ? ` / ${m.total}회` : ""}
                      </span>
                      {(m.late > 0 || m.absent > 0 || m.earlyLeave > 0) && (
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          (
                          {[
                            m.late > 0 ? `지각 ${m.late}` : "",
                            m.absent > 0 ? `결석 ${m.absent}` : "",
                            m.earlyLeave > 0 ? `조퇴 ${m.earlyLeave}` : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                          )
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {STATUS_BUTTONS.map((st) => {
                        const active = rec?.attendance === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={savingId === stu.id}
                            onClick={() => markStatus(stu, st)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                              active
                                ? ATTENDANCE_META[st].activeCls
                                : "bg-white text-slate-600 border-slate-200 hover:border-slate-900 hover:text-slate-900"
                            }`}
                          >
                            {ATTENDANCE_META[st].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
