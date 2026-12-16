"use client";

import { useState } from "react";
import {
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
  SlidersHorizontal,
  RotateCcw,
  MessageSquareQuote,
  CheckSquare,
  Square,
  Printer,
  FileArchive,
  FileText,
  Loader2,
} from "lucide-react";
import {
  downloadWrongNotesZip,
  openCombinedPrintWindow,
  buildSingleStudentPrintHTML,
} from "@/lib/wrongNoteGenerator";
import {
  StudentFeedbackState,
  DEFAULT_WEEKLY_NOTICE,
  HOMEWORK_OPTIONS,
  CLINIC_OPTIONS,
  WEEKLY_OPTIONS,
  VOCAB_OPTIONS,
  ESSAY_OPTIONS,
  FOLLOWUP_OPTIONS,
  generateNaturalClinicFeedback,
  HomeworkLevel,
  ClinicLevel,
  WeeklyTestLevel,
  VocabLevel,
  EssayLevel,
  FollowupOption,
} from "@/lib/clinicFeedbackGenerator";

const CATEGORY_OPTIONS = [
  "어법",
  "어휘",
  "대의추론",
  "빈칸추론",
  "내용일치",
  "함축의미추론",
  "흐름/순서",
  "지칭/요약",
  "장문독해",
  "논술형",
  "기타",
];

function getGrade(rank: number | null, percentage: number): string {
  if (percentage < 20) return "3등급 이하";
  if (percentage < 40) return "3등급 이하";
  if (percentage < 60) return "3등급";
  if (!rank) return "미집계";
  if (rank <= 6) return "1등급";
  if (rank <= 24) return "2등급";
  if (rank <= 31) return "3등급";
  return "3등급";
}

export function ClinicFeedbackCards({
  exam,
  submissions,
  questions,
  wrongAnswers,
  avg,
}: {
  exam: any;
  submissions: any[];
  questions: any[];
  wrongAnswers: { submission_id: string; question_id: string }[];
  avg: number;
}) {
  // 문항번호 → 카테고리 매핑 (DB에서 초기값 로드)
  const [categoryMap, setCategoryMap] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    for (const q of questions) {
      if (q.category) init[q.question_number] = q.category;
    }
    return init;
  });
  const [showCategoryPanel, setShowCategoryPanel] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 주간 공통 안내 문구
  const [weeklyNotice, setWeeklyNotice] = useState<string>(DEFAULT_WEEKLY_NOTICE);

  // 성적 및 오답유형 부록 첨부 여부
  const [includeScoreTable, setIncludeScoreTable] = useState<boolean>(false);
  const [includeWrongTypes, setIncludeWrongTypes] = useState<boolean>(false);

  // 학생별 피드백 상태
  const [feedbacks, setFeedbacks] = useState<Record<string, StudentFeedbackState>>(() => {
    const init: Record<string, StudentFeedbackState> = {};
    submissions.forEach((sub) => {
      init[sub.id] = {
        homework: "poor",
        clinic: "poor",
        weekly: "incomplete",
        vocab: "none",
        essay: "none",
        followup: "weekend_assignment",
      };
    });
    return init;
  });

  // 직접 수정한 메시지 캐시
  const [customMessages, setCustomMessages] = useState<Record<string, string>>({});

  // 일괄 적용용 상태
  const [batchState, setBatchState] = useState<StudentFeedbackState>({
    homework: "normal",
    clinic: "normal",
    weekly: "normal",
    vocab: "none",
    essay: "none",
    followup: "next_class",
  });

  // 오답노트 일괄 다운로드 & 인쇄 상태
  const [wrongNoteLoading, setWrongNoteLoading] = useState(false);
  const [wrongNoteProgress, setWrongNoteProgress] = useState<{ current: number; total: number } | null>(null);
  const [studentWrongLoading, setStudentWrongLoading] = useState<string | null>(null);

  const handleCategoryChange = async (q: any, value: string) => {
    setCategoryMap((prev) => ({ ...prev, [q.question_number]: value }));
    await fetch(`/api/admin/questions/${q.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: value }),
    });
  };

  // submissionId → 틀린 question_id 목록
  const wrongBySubmission: Record<string, Set<string>> = {};
  for (const wa of wrongAnswers) {
    if (!wrongBySubmission[wa.submission_id]) {
      wrongBySubmission[wa.submission_id] = new Set();
    }
    wrongBySubmission[wa.submission_id].add(wa.question_id);
  }

  // questionId → question_number & type
  const qNumById: Record<string, number> = {};
  const qTypeById: Record<string, string> = {};
  for (const q of questions) {
    qNumById[q.id] = q.question_number;
    qTypeById[q.id] = q.question_type;
  }

  // 개별 학생 오답 번호 계산
  const getWrongQNums = (subId: string) => {
    const wrongQIds = wrongBySubmission[subId] || new Set<string>();
    return [...wrongQIds]
      .filter((id) => qTypeById[id] !== "short_answer" && categoryMap[qNumById[id]] !== "논술형")
      .map((id) => qNumById[id])
      .filter(Boolean)
      .sort((a, b) => a - b);
  };

  // 문항 유형 텍스트 생성
  const generateWrongTypesSection = (wrongQNums: number[]) => {
    if (wrongQNums.length === 0) return "[오답 유형]\n  · 모든 문항 정답!";
    const byCat: Record<string, number[]> = {};
    const uncategorized: number[] = [];
    for (const n of wrongQNums) {
      const cat = categoryMap[n];
      if (cat) {
        byCat[cat] = [...(byCat[cat] || []), n];
      } else {
        uncategorized.push(n);
      }
    }
    const lines: string[] = ["[객관식 오답 유형]"];
    for (const cat of CATEGORY_OPTIONS) {
      if (byCat[cat]?.length) {
        lines.push(`  · ${cat}: ${byCat[cat].map((n) => `${n}번`).join(", ")}`);
      }
    }
    if (uncategorized.length) {
      lines.push(`  · 기타: ${uncategorized.map((n) => `${n}번`).join(", ")}`);
    }
    return lines.join("\n");
  };

  // 학생별 최종 메시지 조합
  const buildMessage = (sub: any, state: StudentFeedbackState) => {
    let msg = generateNaturalClinicFeedback({
      teacherTitle: "입시는이쌤 김웅기T",
      weeklyNotice,
      studentName: sub.student_name,
      state,
      includeScoreTable,
      scoreInfo: {
        examTitle: exam?.title,
        score: sub.score,
        totalPoints: sub.total_points,
        percentage: sub.percentage,
        rank: sub.rank,
        totalStudents: submissions.length,
        avgScore: avg,
      },
    });

    if (includeWrongTypes) {
      const wrongNums = getWrongQNums(sub.id);
      msg += `\n\n${generateWrongTypesSection(wrongNums)}`;
    }

    return msg;
  };

  const getStudentMessage = (sub: any) => {
    if (customMessages[sub.id] !== undefined) {
      return customMessages[sub.id];
    }
    const state = feedbacks[sub.id] || {
      homework: "poor",
      clinic: "poor",
      weekly: "incomplete",
      vocab: "none",
      essay: "none",
      followup: "weekend_assignment",
    };
    return buildMessage(sub, state);
  };

  // 개별 필드 변경
  const handleStudentFieldChange = <K extends keyof StudentFeedbackState>(
    subId: string,
    field: K,
    value: StudentFeedbackState[K]
  ) => {
    setFeedbacks((prev) => {
      const sub = submissions.find((s) => s.id === subId);
      const nextState = {
        ...(prev[subId] || {
          homework: "poor",
          clinic: "poor",
          weekly: "incomplete",
          vocab: "none",
          essay: "none",
          followup: "weekend_assignment",
        }),
        [field]: value,
      };
      if (sub) {
        const newMsg = buildMessage(sub, nextState);
        setCustomMessages((cPrev) => ({ ...cPrev, [subId]: newMsg }));
      }
      return { ...prev, [subId]: nextState };
    });
  };

  // 공통 주간 공지 또는 토글 변경 시
  const handleWeeklyNoticeChange = (newNotice: string) => {
    setWeeklyNotice(newNotice);
    const updated: Record<string, string> = {};
    submissions.forEach((sub) => {
      const state = feedbacks[sub.id] || {
        homework: "poor",
        clinic: "poor",
        weekly: "incomplete",
        vocab: "none",
        essay: "none",
        followup: "weekend_assignment",
      };
      let msg = generateNaturalClinicFeedback({
        teacherTitle: "입시는이쌤 김웅기T",
        weeklyNotice: newNotice,
        studentName: sub.student_name,
        state,
        includeScoreTable,
        scoreInfo: {
          examTitle: exam?.title,
          score: sub.score,
          totalPoints: sub.total_points,
          percentage: sub.percentage,
          rank: sub.rank,
          totalStudents: submissions.length,
          avgScore: avg,
        },
      });
      if (includeWrongTypes) {
        msg += `\n\n${generateWrongTypesSection(getWrongQNums(sub.id))}`;
      }
      updated[sub.id] = msg;
    });
    setCustomMessages(updated);
  };

  const handleToggleScoreTable = () => {
    const nextVal = !includeScoreTable;
    setIncludeScoreTable(nextVal);
    const updated: Record<string, string> = {};
    submissions.forEach((sub) => {
      const state = feedbacks[sub.id] || {
        homework: "poor",
        clinic: "poor",
        weekly: "incomplete",
        vocab: "none",
        essay: "none",
        followup: "weekend_assignment",
      };
      let msg = generateNaturalClinicFeedback({
        teacherTitle: "입시는이쌤 김웅기T",
        weeklyNotice,
        studentName: sub.student_name,
        state,
        includeScoreTable: nextVal,
        scoreInfo: {
          examTitle: exam?.title,
          score: sub.score,
          totalPoints: sub.total_points,
          percentage: sub.percentage,
          rank: sub.rank,
          totalStudents: submissions.length,
          avgScore: avg,
        },
      });
      if (includeWrongTypes) {
        msg += `\n\n${generateWrongTypesSection(getWrongQNums(sub.id))}`;
      }
      updated[sub.id] = msg;
    });
    setCustomMessages(updated);
  };

  const handleToggleWrongTypes = () => {
    const nextVal = !includeWrongTypes;
    setIncludeWrongTypes(nextVal);
    const updated: Record<string, string> = {};
    submissions.forEach((sub) => {
      const state = feedbacks[sub.id] || {
        homework: "poor",
        clinic: "poor",
        weekly: "incomplete",
        vocab: "none",
        essay: "none",
        followup: "weekend_assignment",
      };
      let msg = generateNaturalClinicFeedback({
        teacherTitle: "입시는이쌤 김웅기T",
        weeklyNotice,
        studentName: sub.student_name,
        state,
        includeScoreTable,
        scoreInfo: {
          examTitle: exam?.title,
          score: sub.score,
          totalPoints: sub.total_points,
          percentage: sub.percentage,
          rank: sub.rank,
          totalStudents: submissions.length,
          avgScore: avg,
        },
      });
      if (nextVal) {
        msg += `\n\n${generateWrongTypesSection(getWrongQNums(sub.id))}`;
      }
      updated[sub.id] = msg;
    });
    setCustomMessages(updated);
  };

  // 일괄 프리셋 적용
  const handleApplyBatch = () => {
    const newFeedbacks: Record<string, StudentFeedbackState> = {};
    const newMessages: Record<string, string> = {};
    submissions.forEach((sub) => {
      newFeedbacks[sub.id] = { ...batchState };
      newMessages[sub.id] = buildMessage(sub, batchState);
    });
    setFeedbacks(newFeedbacks);
    setCustomMessages(newMessages);
  };

  // 개별 리셋
  const handleResetStudentMessage = (sub: any) => {
    const state = feedbacks[sub.id] || {
      homework: "poor",
      clinic: "poor",
      weekly: "incomplete",
      vocab: "none",
      essay: "none",
      followup: "weekend_assignment",
    };
    const defaultMsg = buildMessage(sub, state);
    setCustomMessages((prev) => ({ ...prev, [sub.id]: defaultMsg }));
  };

  // 복사
  const handleCopy = async (sub: any) => {
    const msg = getStudentMessage(sub);
    await navigator.clipboard.writeText(msg);
    setCopiedId(sub.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // 전체 학생 개인별 오답노트 일괄 ZIP 다운로드
  const handleBatchWrongNotesZip = async () => {
    if (submissions.length === 0) {
      alert("다운로드할 응시 학생이 없습니다.");
      return;
    }
    setWrongNoteLoading(true);
    setWrongNoteProgress({ current: 0, total: submissions.length });
    try {
      const res = await fetch(`/api/admin/wrongnote?examId=${exam.id}&studentId=all`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "오답 데이터를 불러오지 못했습니다.");
      }
      const data = await res.json();
      const studentsData = data.students || [];
      const safeExamTitle = (exam?.title || "시험").replace(/[/\\?%*:|"<>]/g, "_");
      await downloadWrongNotesZip(
        studentsData,
        `${safeExamTitle}_개인별_오답노트`,
        (current, total) => setWrongNoteProgress({ current, total })
      );
    } catch (e: any) {
      alert(e.message || "오류가 발생했습니다.");
    } finally {
      setWrongNoteLoading(false);
      setWrongNoteProgress(null);
    }
  };

  // 전체 학생 오답노트 일괄 인쇄 (PDF)
  const handleBatchWrongNotesPrint = async () => {
    if (submissions.length === 0) {
      alert("인쇄할 응시 학생이 없습니다.");
      return;
    }
    setWrongNoteLoading(true);
    try {
      const res = await fetch(`/api/admin/wrongnote?examId=${exam.id}&studentId=all`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "오답 데이터를 불러오지 못했습니다.");
      }
      const data = await res.json();
      const studentsData = data.students || [];
      const safeExamTitle = exam?.title || "시험";
      openCombinedPrintWindow(studentsData, `${safeExamTitle} - 전체 학생 맞춤 오답노트`);
    } catch (e: any) {
      alert(e.message || "오류가 발생했습니다.");
    } finally {
      setWrongNoteLoading(false);
    }
  };

  // 개별 학생 오답노트 즉시 인쇄
  const handleStudentWrongNotePrint = async (sub: any) => {
    setStudentWrongLoading(sub.id);
    try {
      const param = sub.student_id ? `studentId=${sub.student_id}` : `studentName=${encodeURIComponent(sub.student_name)}`;
      const res = await fetch(`/api/admin/wrongnote?examId=${exam.id}&${param}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "오답 데이터를 불러오지 못했습니다.");
      }
      const data = await res.json();
      const items = data.items || [];
      if (items.length === 0) {
        alert(`${sub.student_name} 학생은 오답이 없습니다. (100점 만점 💯)`);
        return;
      }
      const html = buildSingleStudentPrintHTML(sub.student_name, items, null, { autoPrint: true });
      const win = window.open("", "_blank");
      if (!win) {
        alert("브라우저의 팝업 차단을 해제해주세요.");
        return;
      }
      win.document.write(html);
      win.document.close();
    } catch (e: any) {
      alert(e.message || "오류가 발생했습니다.");
    } finally {
      setStudentWrongLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 상단 공통 설정 패널 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-slate-900">
                입시는이쌤 김웅기T 클리닉 피드백
              </span>
              <span className="text-xs bg-teal-50 text-teal-800 border border-teal-200 font-bold px-2.5 py-0.5 rounded-full">
                응시 {submissions.length}명 · 반 평균 {avg}점
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              선생님의 실제 학부모 알림장 어조에 맞춰 자연스러운 문맥으로 자동 생성되며, 직접 수정 후 바로 복사할 수 있습니다.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* 성적표 첨부 토글 */}
            <button
              onClick={handleToggleScoreTable}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                includeScoreTable
                  ? "bg-teal-50 text-teal-700 border-teal-300"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {includeScoreTable ? (
                <CheckSquare className="w-4 h-4 text-teal-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              성적표 요약 첨부
            </button>

            {/* 오답 유형 첨부 토글 */}
            <button
              onClick={handleToggleWrongTypes}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                includeWrongTypes
                  ? "bg-teal-50 text-teal-700 border-teal-300"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {includeWrongTypes ? (
                <CheckSquare className="w-4 h-4 text-teal-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              오답 문항 유형 첨부
            </button>

            {/* 개인별 오답노트 전체 ZIP 다운로드 버튼 */}
            <button
              onClick={handleBatchWrongNotesZip}
              disabled={wrongNoteLoading || submissions.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white text-xs font-bold shadow-sm transition-all disabled:opacity-50 whitespace-nowrap"
            >
              {wrongNoteLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    오답노트 압축 중 ({wrongNoteProgress?.current}/{wrongNoteProgress?.total})
                  </span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  <span>오답노트 전체 (ZIP)</span>
                </>
              )}
            </button>

            {/* 개인별 오답노트 일괄 인쇄 (PDF) 버튼 */}
            <button
              onClick={handleBatchWrongNotesPrint}
              disabled={wrongNoteLoading || submissions.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-rose-300 text-rose-700 bg-rose-50 hover:bg-rose-100 transition-all disabled:opacity-50 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>오답노트 일괄 인쇄</span>
            </button>
          </div>
        </div>

        {/* 주간 공통 안내문 입력창 */}
        <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-1.5">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <MessageSquareQuote className="w-3.5 h-3.5 text-teal-600" />
            이번 주 공통 진도 & 클리닉 안내 문구 (전체 학생 첫 문단에 자동 반영)
          </label>
          <input
            type="text"
            value={weeklyNotice}
            onChange={(e) => handleWeeklyNoticeChange(e.target.value)}
            placeholder="예: 이번 주에는 모의고사 진도를 많이 나가서, 클리닉을 2회차에 걸쳐서 진행합니다."
            className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 outline-none focus:border-teal-500 shadow-inner"
          />
        </div>
      </div>

      {/* 전체 일괄 적용 툴바 */}
      <div className="bg-slate-50/80 rounded-2xl border border-slate-200 p-4">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-teal-600" />
            <span className="text-xs font-bold text-slate-800">
              전체 학생 피드백 일괄 프리셋
            </span>
            <span className="text-[11px] text-slate-500">
              (한 번에 전체 설정 후, 미흡하거나 특이사항이 있는 학생만 개별 수정)
            </span>
          </div>
          <button
            onClick={handleApplyBatch}
            className="text-xs font-bold bg-slate-900 hover:bg-black text-white px-3.5 py-1.5 rounded-lg transition-colors shadow-sm"
          >
            선택 옵션 전원 일괄 적용
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {/* 과제 */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 block">과제/복습</label>
            <select
              value={batchState.homework}
              onChange={(e) =>
                setBatchState((prev) => ({ ...prev, homework: e.target.value as HomeworkLevel }))
              }
              className="w-full text-xs font-semibold px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 outline-none"
            >
              {HOMEWORK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* 클리닉 */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 block">당일 클리닉</label>
            <select
              value={batchState.clinic}
              onChange={(e) =>
                setBatchState((prev) => ({ ...prev, clinic: e.target.value as ClinicLevel }))
              }
              className="w-full text-xs font-semibold px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 outline-none"
            >
              {CLINIC_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* 주간테스트 */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 block">주간테스트</label>
            <select
              value={batchState.weekly}
              onChange={(e) =>
                setBatchState((prev) => ({ ...prev, weekly: e.target.value as WeeklyTestLevel }))
              }
              className="w-full text-xs font-semibold px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 outline-none"
            >
              {WEEKLY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* 단어시험 */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 block">단어시험</label>
            <select
              value={batchState.vocab}
              onChange={(e) =>
                setBatchState((prev) => ({ ...prev, vocab: e.target.value as VocabLevel }))
              }
              className="w-full text-xs font-semibold px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 outline-none"
            >
              {VOCAB_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* 서술형 */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 block">서술형</label>
            <select
              value={batchState.essay}
              onChange={(e) =>
                setBatchState((prev) => ({ ...prev, essay: e.target.value as EssayLevel }))
              }
              className="w-full text-xs font-semibold px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 outline-none"
            >
              {ESSAY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* 보충 / 당부 */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-600 block">보충·가정당부</label>
            <select
              value={batchState.followup}
              onChange={(e) =>
                setBatchState((prev) => ({ ...prev, followup: e.target.value as FollowupOption }))
              }
              className="w-full text-xs font-semibold px-2 py-1.5 rounded-lg border border-teal-200 bg-teal-50/50 font-semibold text-teal-900 outline-none"
            >
              {FOLLOWUP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 문항 카테고리 설정 아코디언 */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <button
          onClick={() => setShowCategoryPanel((v) => !v)}
          className="w-full flex items-center justify-between px-5 py-3 bg-slate-100/70 border-b border-slate-200 hover:bg-slate-100 transition-colors"
        >
          <span className="text-xs font-bold text-slate-800">문항별 유형 설정 (선택사항 - 오답 유형 분석용)</span>
          {showCategoryPanel ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
        </button>

        {showCategoryPanel && (
          <div className="p-5">
            <p className="text-xs text-slate-500 font-medium mb-4">각 문항에 유형을 지정하면 상단에서 &apos;오답 문항 유형 첨부&apos; 선택 시 유형별 번호가 분류되어 메시지에 첨부됩니다.</p>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {questions.map((q) => (
                <div key={q.id} className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-700">{q.question_number}번</label>
                  <select
                    value={categoryMap[q.question_number] || ""}
                    onChange={(e) => handleCategoryChange(q, e.target.value)}
                    className="text-[12px] border border-slate-300 rounded-md px-2 py-1 bg-white text-slate-800 font-medium focus:outline-none focus:border-teal-500"
                  >
                    <option value="">미지정</option>
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 학생별 카드 목록 */}
      <div className="space-y-5">
        {submissions.map((sub) => {
          const studentState = feedbacks[sub.id] || {
            homework: "poor",
            clinic: "poor",
            weekly: "incomplete",
            vocab: "none",
            essay: "none",
            followup: "weekend_assignment",
          };
          const wrongQNums = getWrongQNums(sub.id);
          const msg = getStudentMessage(sub);
          const copied = copiedId === sub.id;

          return (
            <div
              key={sub.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
            >
              {/* 학생 요약 헤더 */}
              <div className="flex items-center justify-between px-5 py-3.5 bg-slate-100/70 border-b border-slate-200 flex-wrap gap-2">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-bold text-slate-900 text-[15px]">{sub.student_name}</span>
                  <span className="text-sm text-slate-700 font-semibold">
                    {sub.score}/{sub.total_points}점 ({sub.percentage}%)
                  </span>
                  {sub.rank && (
                    <span className="text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
                      {sub.rank}위
                    </span>
                  )}
                  <span className="text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                    {getGrade(sub.rank, sub.percentage)}
                  </span>
                  {wrongQNums.length > 0 && (
                    <span className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                      오답 {wrongQNums.length}개
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleStudentWrongNotePrint(sub)}
                    disabled={studentWrongLoading === sub.id}
                    title={`${sub.student_name} 학생 맞춤 오답노트 인쇄`}
                    className="inline-flex items-center gap-1.5 text-[13px] font-semibold px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-all disabled:opacity-50"
                  >
                    {studentWrongLoading === sub.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Printer className="w-3.5 h-3.5" />
                    )}
                    오답노트
                  </button>
                  <button
                    onClick={() => handleResetStudentMessage(sub)}
                    title="선택한 옵션 기준으로 기본 문구 다시 생성"
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> 재생성
                  </button>
                  <button
                    onClick={() => handleCopy(sub)}
                    className={`inline-flex items-center gap-1.5 text-[13px] font-bold px-4 py-1.5 rounded-lg transition-all shadow-sm ${
                      copied
                        ? "bg-emerald-600 text-white"
                        : "bg-teal-600 hover:bg-teal-700 text-white"
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> 복사됨
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> 문구 복사
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 항목별 맞춤 피드백 드롭다운 셀렉터 */}
              <div className="px-5 py-3.5 bg-slate-50/60 border-b border-slate-200">
                <div className="flex items-center gap-1.5 mb-2.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                  <span className="text-xs font-bold text-slate-700">
                    학생 맞춤 상황 선택
                  </span>
                  <span className="text-[11px] text-slate-400">
                    (선택 즉시 아래 문맥에 자연스럽게 조합됨)
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {/* 과제 */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-600 block">과제/복습</span>
                    <select
                      value={studentState.homework}
                      onChange={(e) =>
                        handleStudentFieldChange(
                          sub.id,
                          "homework",
                          e.target.value as HomeworkLevel
                        )
                      }
                      className={`w-full text-xs px-2 py-1.5 rounded-lg border font-semibold outline-none transition-all ${
                        studentState.homework === "excellent"
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                          : studentState.homework === "normal"
                          ? "bg-blue-50 border-blue-300 text-blue-800"
                          : studentState.homework === "poor"
                          ? "bg-rose-50 border-rose-300 text-rose-800"
                          : "bg-white border-slate-200 text-slate-500"
                      }`}
                    >
                      {HOMEWORK_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* 클리닉 */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-600 block">당일 클리닉</span>
                    <select
                      value={studentState.clinic}
                      onChange={(e) =>
                        handleStudentFieldChange(
                          sub.id,
                          "clinic",
                          e.target.value as ClinicLevel
                        )
                      }
                      className={`w-full text-xs px-2 py-1.5 rounded-lg border font-semibold outline-none transition-all ${
                        studentState.clinic === "excellent"
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                          : studentState.clinic === "normal"
                          ? "bg-blue-50 border-blue-300 text-blue-800"
                          : studentState.clinic === "poor"
                          ? "bg-rose-50 border-rose-300 text-rose-800"
                          : "bg-white border-slate-200 text-slate-500"
                      }`}
                    >
                      {CLINIC_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* 주간테스트 */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-600 block">주간테스트</span>
                    <select
                      value={studentState.weekly}
                      onChange={(e) =>
                        handleStudentFieldChange(
                          sub.id,
                          "weekly",
                          e.target.value as WeeklyTestLevel
                        )
                      }
                      className={`w-full text-xs px-2 py-1.5 rounded-lg border font-semibold outline-none transition-all ${
                        studentState.weekly === "excellent"
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                          : studentState.weekly === "normal"
                          ? "bg-blue-50 border-blue-300 text-blue-800"
                          : studentState.weekly === "poor" || studentState.weekly === "incomplete"
                          ? "bg-amber-50 border-amber-300 text-amber-900"
                          : "bg-white border-slate-200 text-slate-500"
                      }`}
                    >
                      {WEEKLY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* 단어시험 */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-600 block">단어시험</span>
                    <select
                      value={studentState.vocab}
                      onChange={(e) =>
                        handleStudentFieldChange(
                          sub.id,
                          "vocab",
                          e.target.value as VocabLevel
                        )
                      }
                      className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 outline-none"
                    >
                      {VOCAB_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* 서술형 */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-600 block">서술형</span>
                    <select
                      value={studentState.essay}
                      onChange={(e) =>
                        handleStudentFieldChange(
                          sub.id,
                          "essay",
                          e.target.value as EssayLevel
                        )
                      }
                      className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 outline-none"
                    >
                      {ESSAY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* 보충 및 당부 */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-600 block">보충·가정당부</span>
                    <select
                      value={studentState.followup}
                      onChange={(e) =>
                        handleStudentFieldChange(
                          sub.id,
                          "followup",
                          e.target.value as FollowupOption
                        )
                      }
                      className="w-full text-xs px-2 py-1.5 rounded-lg border border-teal-200 bg-teal-50/50 font-semibold text-teal-900 outline-none"
                    >
                      {FOLLOWUP_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 메시지 실시간 편집 및 미리보기 */}
              <div className="p-4 bg-white">
                <textarea
                  rows={8}
                  value={msg}
                  onChange={(e) =>
                    setCustomMessages((prev) => ({ ...prev, [sub.id]: e.target.value }))
                  }
                  className="w-full text-[13.5px] text-slate-800 font-normal leading-relaxed whitespace-pre-wrap font-sans p-3 rounded-xl border border-slate-200 focus:border-teal-400 focus:ring-1 focus:ring-teal-200 outline-none transition-all resize-y"
                  placeholder="피드백 메시지 내용"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
