"use client";

import { useState } from "react";
import {
  Copy,
  Check,
  Loader2,
  Sparkles,
  SlidersHorizontal,
  FileArchive,
  MessageSquareQuote,
  RotateCcw,
  CheckSquare,
  Square,
  Printer,
  FileText,
} from "lucide-react";
import JSZip from "jszip";
import { StudentTrendDownload, fetchAndDrawStudentTrendBlob } from "./StudentTrendDownload";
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

type Submission = {
  id: string;
  student_id: string | null;
  student_name: string;
  score: number;
  total_points: number;
  percentage: number;
  rank: number | null;
};

export function FeedbackCards({
  exam,
  submissions,
  avg,
}: {
  exam: any;
  submissions: Submission[];
  avg: number;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 주간 공통 안내 문구
  const [weeklyNotice, setWeeklyNotice] = useState<string>(DEFAULT_WEEKLY_NOTICE);

  // 성적표 요약 표 첨부 여부 (기본은 자연스러운 알림장 멘트형)
  const [includeScoreTable, setIncludeScoreTable] = useState<boolean>(false);

  // 학생별 피드백 상태 (subId -> StudentFeedbackState)
  const [feedbacks, setFeedbacks] = useState<Record<string, StudentFeedbackState>>(() => {
    const init: Record<string, StudentFeedbackState> = {};
    submissions.forEach((sub) => {
      // 기본값 설정 (사용자가 쉽게 변경할 수 있는 자연스러운 기본 프리셋)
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

  // 학생별 직접 편집한 메시지 (subId -> string)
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

  // ZIP 일괄 다운로드 상태
  const [zipLoading, setZipLoading] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number } | null>(null);

  // 오답노트 일괄 다운로드 & 인쇄 상태
  const [wrongNoteLoading, setWrongNoteLoading] = useState(false);
  const [wrongNoteProgress, setWrongNoteProgress] = useState<{ current: number; total: number } | null>(null);
  const [studentWrongLoading, setStudentWrongLoading] = useState<string | null>(null);

  // 개별 학생 피드백 옵션 변경
  const handleStudentFieldChange = <K extends keyof StudentFeedbackState>(
    subId: string,
    field: K,
    value: StudentFeedbackState[K]
  ) => {
    setFeedbacks((prev) => {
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

      // 옵션을 변경하면 직접 편집 버퍼를 초기화하여 새 옵션 문구로 즉시 반영
      const newMsg = generateNaturalClinicFeedback({
        teacherTitle: "입시는이쌤 김웅기T",
        weeklyNotice,
        studentName: submissions.find((s) => s.id === subId)?.student_name || "학생",
        state: nextState,
        includeScoreTable,
        scoreInfo: {
          examTitle: exam?.title,
          score: submissions.find((s) => s.id === subId)?.score,
          totalPoints: submissions.find((s) => s.id === subId)?.total_points,
          percentage: submissions.find((s) => s.id === subId)?.percentage,
          rank: submissions.find((s) => s.id === subId)?.rank,
          totalStudents: submissions.length,
          avgScore: avg,
        },
      });

      setCustomMessages((cPrev) => ({ ...cPrev, [subId]: newMsg }));
      return { ...prev, [subId]: nextState };
    });
  };

  // 학생 현재 메시지 계산
  const getStudentMessage = (sub: Submission) => {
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
    return generateNaturalClinicFeedback({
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
  };

  // 공통 주간 공지 또는 성적표 포함 여부 변경 시 전체 메시지 재생성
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
      updated[sub.id] = generateNaturalClinicFeedback({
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
      updated[sub.id] = generateNaturalClinicFeedback({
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
    });
    setCustomMessages(updated);
  };

  // 일괄 적용 실행
  const handleApplyBatch = () => {
    const newFeedbacks: Record<string, StudentFeedbackState> = {};
    const newMessages: Record<string, string> = {};

    submissions.forEach((sub) => {
      newFeedbacks[sub.id] = { ...batchState };
      newMessages[sub.id] = generateNaturalClinicFeedback({
        teacherTitle: "입시는이쌤 김웅기T",
        weeklyNotice,
        studentName: sub.student_name,
        state: batchState,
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
    });

    setFeedbacks(newFeedbacks);
    setCustomMessages(newMessages);
  };

  // 개별 학생 메시지 리셋
  const handleResetStudentMessage = (sub: Submission) => {
    const state = feedbacks[sub.id] || {
      homework: "poor",
      clinic: "poor",
      weekly: "incomplete",
      vocab: "none",
      essay: "none",
      followup: "weekend_assignment",
    };
    const defaultMsg = generateNaturalClinicFeedback({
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
    setCustomMessages((prev) => ({ ...prev, [sub.id]: defaultMsg }));
  };

  // 메시지 복사
  const handleCopy = async (sub: Submission) => {
    const msg = getStudentMessage(sub);
    await navigator.clipboard.writeText(msg);
    setCopiedId(sub.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // 전체 학생 추이 이미지 일괄 ZIP 다운로드
  const handleBatchZipDownload = async () => {
    if (submissions.length === 0) {
      alert("다운로드할 응시 학생이 없습니다.");
      return;
    }
    setZipLoading(true);
    setZipProgress({ current: 0, total: submissions.length });

    try {
      const zip = new JSZip();
      let successCount = 0;

      for (let i = 0; i < submissions.length; i++) {
        const sub = submissions[i];
        setZipProgress({ current: i + 1, total: submissions.length });
        try {
          const blob = await fetchAndDrawStudentTrendBlob(sub.student_id, sub.student_name);
          if (blob) {
            const safeName = sub.student_name.replace(/[/\\?%*:|"<>]/g, "_");
            zip.file(`${safeName}_성적추이.png`, blob);
            successCount++;
          }
        } catch (err) {
          console.error(`추이 이미지 생성 실패 (${sub.student_name}):`, err);
        }
      }

      if (successCount === 0) {
        throw new Error("생성된 추이 이미지가 없습니다.");
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement("a");
      const safeExamTitle = (exam?.title || "시험").replace(/[/\\?%*:|"<>]/g, "_");
      link.download = `${safeExamTitle}_응시학생전체_성적추이.zip`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      alert(e.message || "ZIP 생성 중 오류가 발생했습니다.");
    } finally {
      setZipLoading(false);
      setZipProgress(null);
    }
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
  const handleStudentWrongNotePrint = async (sub: Submission) => {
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
      {/* 상단 공통 설정 & 액션 바 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-slate-900">
                입시는이쌤 김웅기T 클리닉 피드백
              </span>
              <span className="text-xs bg-purple-100 text-purple-800 font-bold px-2.5 py-0.5 rounded-full">
                응시 {submissions.length}명 · 반 평균 {avg}점
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              실제 학부모 전송용 자연스러운 문장형 피드백을 실시간으로 조합하며, 필요 시 직접 수정 후 복사할 수 있습니다.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* 성적표 첨부 토글 */}
            <button
              onClick={handleToggleScoreTable}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                includeScoreTable
                  ? "bg-purple-50 text-purple-700 border-purple-300"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {includeScoreTable ? (
                <CheckSquare className="w-4 h-4 text-purple-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              성적표 요약 표 첨부
            </button>

            {/* 전체 학생 추이 이미지 일괄 다운로드 버튼 */}
            <button
              onClick={handleBatchZipDownload}
              disabled={zipLoading || submissions.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold shadow-sm transition-all disabled:opacity-50 whitespace-nowrap"
            >
              {zipLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    추이 압축 중 ({zipProgress?.current}/{zipProgress?.total})
                  </span>
                </>
              ) : (
                <>
                  <FileArchive className="w-4 h-4" />
                  <span>추이 이미지 (ZIP)</span>
                </>
              )}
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
            <MessageSquareQuote className="w-3.5 h-3.5 text-purple-600" />
            이번 주 공통 진도 & 클리닉 안내 문구 (전체 학생 첫 문단에 자동 반영)
          </label>
          <input
            type="text"
            value={weeklyNotice}
            onChange={(e) => handleWeeklyNoticeChange(e.target.value)}
            placeholder="예: 이번 주에는 모의고사 진도를 많이 나가서, 클리닉을 2회차에 걸쳐서 진행합니다."
            className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 outline-none focus:border-purple-500 shadow-inner"
          />
        </div>
      </div>

      {/* 전체 일괄 적용 툴바 */}
      <div className="bg-slate-50/80 rounded-2xl border border-slate-200 p-4">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-purple-600" />
            <span className="text-xs font-bold text-slate-800">
              전체 학생 피드백 일괄 프리셋
            </span>
            <span className="text-[11px] text-slate-500">
              (한 번에 전체 설정 후, 미흡한 학생만 개별 수정하여 작업 시간 단축)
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
              className="w-full text-xs font-semibold px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 outline-none"
            >
              {FOLLOWUP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 개별 학생 카드 목록 */}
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
          const msg = getStudentMessage(sub);
          const copied = copiedId === sub.id;

          return (
            <div
              key={sub.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
            >
              {/* 학생 요약 헤더 */}
              <div className="flex items-center justify-between px-5 py-3.5 bg-slate-100/70 border-b border-slate-200 flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-slate-900 text-[15px]">
                    {sub.student_name}
                  </span>
                  <span className="text-sm text-slate-700 font-semibold">
                    {sub.score}/{sub.total_points}점 ({sub.percentage}%)
                  </span>
                  {sub.rank && (
                    <span className="text-xs font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full">
                      {sub.rank}위
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <StudentTrendDownload
                    studentId={sub.student_id}
                    studentName={sub.student_name}
                  />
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
                        : "bg-purple-600 hover:bg-purple-700 text-white"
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
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  <span className="text-xs font-bold text-slate-700">
                    학생 맞춤 상황 선택
                  </span>
                  <span className="text-[11px] text-slate-400">
                    (선택 즉시 아래 편지글 문맥에 맞게 자연스럽게 조합됨)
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
                      className="w-full text-xs px-2 py-1.5 rounded-lg border border-purple-200 bg-purple-50/50 font-semibold text-purple-900 outline-none"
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
                  className="w-full text-[13.5px] text-slate-800 font-normal leading-relaxed whitespace-pre-wrap font-sans p-3 rounded-xl border border-slate-200 focus:border-purple-400 focus:ring-1 focus:ring-purple-200 outline-none transition-all resize-y"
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
