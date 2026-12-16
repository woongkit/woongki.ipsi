"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Copy,
  Check,
  Printer,
  FileArchive,
  Loader2,
  ChevronDown,
  ChevronUp,
  FileText,
  Users,
} from "lucide-react";
import {
  WrongItem,
  StudentWrongNoteData,
  buildSingleStudentPrintHTML,
  buildSingleStudentText,
  downloadWrongNotesZip,
  openCombinedPrintWindow,
} from "@/lib/wrongNoteGenerator";

type Student = {
  id: string;
  name: string;
  class_name: string | null;
};

type Exam = {
  id: string;
  title: string;
  type: string;
  exam_date: string | null;
};

export function WrongNoteClient({
  students,
  exams,
}: {
  students: Student[];
  exams: Exam[];
}) {
  const [selectedStudentId, setSelectedStudentId] = useState("all");
  const [selectedExamIds, setSelectedExamIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  // 다중 학생 결과 (전체/반별)
  const [studentsData, setStudentsData] = useState<StudentWrongNoteData[] | null>(null);
  // 단일 학생 결과
  const [singleStudentData, setSingleStudentData] = useState<StudentWrongNoteData | null>(null);

  // ZIP 압축 다운로드 진행 상태
  const [zipLoading, setZipLoading] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ current: number; total: number } | null>(null);

  // 복사 상태 관리 (학생 ID -> boolean)
  const [copiedMap, setCopiedMap] = useState<Record<string, boolean>>({});

  // 문제 미리보기 아코디언 상태 (학생 ID -> boolean)
  const [expandedStudents, setExpandedStudents] = useState<Record<string, boolean>>({});

  // 반별 그룹핑
  const classGroups: Record<string, Student[]> = {};
  for (const s of students) {
    const key = s.class_name || "기타";
    if (!classGroups[key]) classGroups[key] = [];
    classGroups[key].push(s);
  }

  const regularExams = exams.filter((e) => e.type !== "homework");
  const homeworkExams = exams.filter((e) => e.type === "homework");

  const toggleExam = (id: string) => {
    setSelectedExamIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedExamIds(new Set(exams.map((e) => e.id)));
  const deselectAll = () => setSelectedExamIds(new Set());

  // 데이터 조회
  const handleFetch = async () => {
    if (!selectedStudentId) {
      alert("학생을 선택해주세요.");
      return;
    }
    if (selectedExamIds.size === 0) {
      alert("시험을 1개 이상 선택해주세요.");
      return;
    }

    setLoading(true);
    setStudentsData(null);
    setSingleStudentData(null);

    try {
      const params = new URLSearchParams({
        studentId: selectedStudentId,
        examIds: [...selectedExamIds].join(","),
      });
      const res = await fetch(`/api/admin/wrongnote?${params}`);
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "오류가 발생했습니다.");
        return;
      }
      const data = await res.json();

      if (selectedStudentId === "all" || selectedStudentId.startsWith("class:")) {
        setStudentsData(data.students || []);
      } else {
        const studentInfo = students.find((s) => s.id === selectedStudentId);
        setSingleStudentData({
          studentId: selectedStudentId,
          studentName: data.studentName || studentInfo?.name || "학생",
          className: studentInfo?.class_name || null,
          items: data.items || [],
        });
      }
    } catch {
      alert("서버 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // 단일 학생 PDF 인쇄
  const handleSinglePrint = (s: StudentWrongNoteData) => {
    if (s.items.length === 0) {
      alert("오답이 없습니다.");
      return;
    }
    const html = buildSingleStudentPrintHTML(s.studentName, s.items, s.className, {
      autoPrint: true,
    });
    const win = window.open("", "_blank");
    if (!win) {
      alert("브라우저의 팝업 차단을 해제해주세요.");
      return;
    }
    win.document.write(html);
    win.document.close();
  };

  // 단일 학생 텍스트 복사
  const handleSingleCopy = async (s: StudentWrongNoteData) => {
    const text = buildSingleStudentText(s.studentName, s.items, s.className);
    await navigator.clipboard.writeText(text);
    setCopiedMap((prev) => ({ ...prev, [s.studentId]: true }));
    setTimeout(() => {
      setCopiedMap((prev) => ({ ...prev, [s.studentId]: false }));
    }, 2000);
  };

  // 문제 미리보기 토글
  const toggleStudentExpand = (studentId: string) => {
    setExpandedStudents((prev) => ({ ...prev, [studentId]: !prev[studentId] }));
  };

  // 전체 학생 일괄 ZIP 다운로드
  const handleBatchZipDownload = async () => {
    if (!studentsData || studentsData.length === 0) return;
    const studentsWithWrongs = studentsData.filter((s) => s.items.length > 0);
    if (studentsWithWrongs.length === 0) {
      alert("오답이 있는 학생이 없습니다.");
      return;
    }

    setZipLoading(true);
    setZipProgress({ current: 0, total: studentsWithWrongs.length });

    try {
      let zipName = "개인별_오답노트";
      if (selectedExamIds.size === 1) {
        const examId = [...selectedExamIds][0];
        const examObj = exams.find((e) => e.id === examId);
        if (examObj) zipName = `${examObj.title}_개인별_오답노트`;
      }
      await downloadWrongNotesZip(studentsData, zipName, (current, total) => {
        setZipProgress({ current, total });
      });
    } catch (e: any) {
      alert(e.message || "압축 파일 생성 중 오류가 발생했습니다.");
    } finally {
      setZipLoading(false);
      setZipProgress(null);
    }
  };

  // 전체 학생 통합 일괄 인쇄 (PDF)
  const handleBatchPrint = () => {
    if (!studentsData || studentsData.length === 0) return;
    let title = "전체 학생 맞춤 오답 노트";
    if (selectedExamIds.size === 1) {
      const examId = [...selectedExamIds][0];
      const examObj = exams.find((e) => e.id === examId);
      if (examObj) title = `${examObj.title} - 전체 학생 오답 노트`;
    }
    openCombinedPrintWindow(studentsData, title);
  };

  // 통계 계산
  const studentsWithWrongs = (studentsData || []).filter((s) => s.items.length > 0);
  const totalWrongsCount = (studentsData || []).reduce((acc, s) => acc + s.items.length, 0);

  return (
    <div className="space-y-6">
      {/* 학생 선택 */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <label className="block text-sm font-bold text-slate-800 mb-2">학생 범위 선택</label>
        <select
          value={selectedStudentId}
          onChange={(e) => setSelectedStudentId(e.target.value)}
          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-red-400"
        >
          <option value="all">👥 전체 학생 일괄 (모든 반)</option>
          {Object.keys(classGroups).map((className) => (
            <option key={`class:${className}`} value={`class:${className}`}>
              🏫 {className} 전체 학생
            </option>
          ))}
          <optgroup label="── 개별 학생 선택 ──">
            {Object.entries(classGroups).map(([className, studs]) =>
              studs.map((s) => (
                <option key={s.id} value={s.id}>
                  [{className}] {s.name}
                </option>
              ))
            )}
          </optgroup>
        </select>
        <p className="text-xs text-slate-500 mt-1.5 font-medium">
          * &apos;전체 학생&apos; 또는 &apos;반 전체&apos;를 선택하시면 모든 학생의 오답노트를 한 번에 일괄 다운로드(ZIP) 및 인쇄(PDF)할 수 있습니다.
        </p>
      </div>

      {/* 시험 선택 */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-bold text-slate-800">시험 / 과제 선택</span>
          <div className="flex gap-2">
            <button
              onClick={selectAll}
              className="text-xs text-blue-600 hover:text-blue-800 font-bold"
            >
              전체 선택
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={deselectAll}
              className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
            >
              전체 해제
            </button>
          </div>
        </div>

        {regularExams.length > 0 && (
          <div className="mb-4">
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">일반 시험</p>
            <div className="space-y-1.5">
              {regularExams.map((exam) => (
                <label
                  key={exam.id}
                  className="flex items-center gap-2.5 cursor-pointer group"
                >
                  <input
                    type="checkbox"
                    checked={selectedExamIds.has(exam.id)}
                    onChange={() => toggleExam(exam.id)}
                    className="w-4 h-4 accent-red-600"
                  />
                  <span className="text-sm text-slate-800 font-medium group-hover:text-red-600 transition-colors">
                    {exam.title}
                    {exam.exam_date && (
                      <span className="text-xs text-slate-500 ml-1.5">
                        {new Date(exam.exam_date).toLocaleDateString("ko-KR", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {homeworkExams.length > 0 && (
          <div>
            <p className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">과제</p>
            <div className="space-y-1.5">
              {homeworkExams.map((exam) => (
                <label
                  key={exam.id}
                  className="flex items-center gap-2.5 cursor-pointer group"
                >
                  <input
                    type="checkbox"
                    checked={selectedExamIds.has(exam.id)}
                    onChange={() => toggleExam(exam.id)}
                    className="w-4 h-4 accent-orange-500"
                  />
                  <span className="text-sm text-slate-800 font-medium group-hover:text-orange-600 transition-colors">
                    {exam.title}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {exams.length === 0 && (
          <p className="text-sm text-slate-500">공개된 시험이 없습니다.</p>
        )}
      </div>

      {/* 불러오기 버튼 */}
      <Button
        onClick={handleFetch}
        disabled={loading}
        className="w-full bg-red-600 hover:bg-red-700 text-white font-bold h-11 text-base shadow-sm"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            객관식 오답 불러오는 중...
          </>
        ) : selectedStudentId === "all" || selectedStudentId.startsWith("class:") ? (
          "전체 대상 학생 객관식 오답 불러오기"
        ) : (
          "학생 객관식 오답 불러오기"
        )}
      </Button>

      {/* 다중 학생 (전체 / 반별) 결과 화면 */}
      {studentsData !== null && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5 shadow-sm">
          {/* 일괄 액션 헤더 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-red-600" />
                <h3 className="text-lg font-black text-slate-900 tracking-tight">
                  객관식 오답 노트 일괄 생성 완료
                </h3>
              </div>
              <p className="text-xs text-slate-600 mt-1 font-medium">
                총 {studentsData.length}명 중{" "}
                <span className="text-rose-600 font-bold">{studentsWithWrongs.length}명 객관식 오답 발생</span> (총 {totalWrongsCount}개 문항)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={handleBatchZipDownload}
                disabled={zipLoading || studentsWithWrongs.length === 0}
                className="bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-bold text-xs gap-1.5 shadow-sm"
              >
                {zipLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    압축 중 ({zipProgress?.current}/{zipProgress?.total})
                  </>
                ) : (
                  <>
                    <FileArchive className="w-4 h-4" />
                    전체 ZIP 다운로드
                  </>
                )}
              </Button>

              <Button
                onClick={handleBatchPrint}
                disabled={studentsWithWrongs.length === 0}
                variant="outline"
                className="border-red-300 text-red-700 hover:bg-red-50 font-bold text-xs gap-1.5"
              >
                <Printer className="w-4 h-4" />
                전체 일괄 인쇄 (PDF)
              </Button>
            </div>
          </div>

          {/* 학생별 카드 목록 */}
          <div className="space-y-3">
            {studentsData.map((s) => {
              const hasWrongs = s.items.length > 0;
              const isExpanded = !!expandedStudents[s.studentId];
              const isCopied = !!copiedMap[s.studentId];

              return (
                <div
                  key={s.studentId}
                  className={`border rounded-xl transition-all ${
                    hasWrongs
                      ? "border-slate-200 bg-white"
                      : "border-slate-100 bg-slate-50/60 opacity-75"
                  }`}
                >
                  <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-slate-900 text-sm">{s.studentName}</span>
                      {s.className && (
                        <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          {s.className}
                        </span>
                      )}
                      {hasWrongs ? (
                        <span className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                          객관식 오답 {s.items.length}문제
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          객관식 오답 없음 (100점 💯)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {hasWrongs && (
                        <>
                          <Button
                            onClick={() => handleSinglePrint(s)}
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs font-bold text-slate-700 hover:bg-slate-50 gap-1"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            인쇄
                          </Button>

                          <Button
                            onClick={() => handleSingleCopy(s)}
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs font-bold text-slate-700 hover:bg-slate-50 gap-1"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                복사됨
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                텍스트
                              </>
                            )}
                          </Button>

                          <Button
                            onClick={() => toggleStudentExpand(s.studentId)}
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs text-slate-500 hover:text-slate-800 px-2"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* 문항 아코디언 미리보기 */}
                  {hasWrongs && isExpanded && (
                    <div className="p-3.5 pt-0 border-t border-slate-100 bg-slate-50/60 rounded-b-xl space-y-2">
                      <div className="pt-2.5 max-h-[280px] overflow-y-auto space-y-2 pr-1">
                        {s.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="border border-slate-200 bg-white rounded-lg p-2.5 text-xs space-y-1"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                                {item.questionNumber != null ? `${item.questionNumber}번` : `Q${idx + 1}`}
                              </span>
                              <span className="text-slate-500 font-semibold">[{item.examTitle}]</span>
                            </div>
                            <p className="text-slate-800 line-clamp-2">{item.questionText}</p>
                            <div className="flex gap-3 pt-0.5 font-medium">
                              <span className="text-emerald-700 font-bold">정답: {item.correctAnswer}</span>
                              <span className="text-rose-600 font-bold">학생 답: {item.studentAnswer || "(미작성)"}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 단일 학생 결과 화면 */}
      {singleStudentData !== null && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-base font-bold text-slate-900">
                {singleStudentData.studentName} · 객관식 오답 {singleStudentData.items.length}문제
              </p>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                {singleStudentData.items.length === 0
                  ? "객관식 오답이 없습니다. (100점 만점)"
                  : "아래 버튼으로 PDF 출력 또는 텍스트 복사"}
              </p>
            </div>
            {singleStudentData.items.length > 0 && (
              <div className="flex gap-2">
                <Button
                  onClick={() => handleSinglePrint(singleStudentData)}
                  variant="outline"
                  className="gap-1.5 border-red-300 text-red-700 hover:bg-red-50 font-bold"
                >
                  <Printer className="w-4 h-4" />
                  PDF 출력
                </Button>
                <button
                  onClick={() => handleSingleCopy(singleStudentData)}
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg transition-all ${
                    copiedMap[singleStudentData.studentId]
                      ? "bg-green-600 text-white"
                      : "bg-slate-900 hover:bg-slate-800 text-white"
                  }`}
                >
                  {copiedMap[singleStudentData.studentId] ? (
                    <>
                      <Check className="w-4 h-4" />
                      복사됨
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      텍스트 복사
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {singleStudentData.items.length > 0 && (
            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
              {singleStudentData.items.map((item, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200 rounded-lg p-3 text-sm bg-slate-50"
                >
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-xs bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded-full border border-red-200">
                      {item.questionNumber != null ? `${item.questionNumber}번` : "?번"}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">[{item.examTitle}]</span>
                  </div>
                  <p className="text-slate-900 font-medium line-clamp-2">{item.questionText}</p>
                  <p className="text-xs mt-1">
                    <span className="text-emerald-700 font-bold">정답 {item.correctAnswer}번</span>
                    <span className="mx-1.5 text-slate-400 font-bold">·</span>
                    <span className="text-rose-700 font-bold">내 답 {item.studentAnswer}번</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
