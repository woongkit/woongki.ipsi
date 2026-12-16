"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowLeft, Contact, Copy, Download, Upload, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { normalizeClassName, WK_CLASSES } from "@/lib/classes";
import {
  buildStep4Message,
  downloadVCard,
  OnboardingState,
  parseAcaOrKakaoText,
  ParsedCandidate,
  parseExcelBuffer,
  WkStudentRow,
} from "@/lib/wk-ops";

const SAMPLE_KAKAO = `신규 등록 공유드립니다 (아카 등록 완료)
이름: 김도윤
학교/학년: 심학고 예비고1
학생: 010-2345-6789
어머님: 010-8765-4321
메모: 중등 90점대, 서술형 집중 희망`;

const SAMPLE_ACA = `번호\t이름\t학교\t학년\t학생연락처\t학부모연락처\t비고
1\t이서연\t교하고\t1학년\t010-3111-2222\t010-4111-2222\t1등급 목표
2\t박준우\t심학고\t2학년\t010-5111-6666\t010-7111-8888\t구문 기초 보완
3\t정하은\t심학고\t3학년\t010-9111-0000\t010-9222-0000\t시간 단축 집중`;

export default function AdminOnboardingPage() {
  const supabase = createClient();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [students, setStudents] = useState<WkStudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [rawText, setRawText] = useState("");
  const [defaultClass, setDefaultClass] = useState("심학1");
  const [importAsNew, setImportAsNew] = useState(true);
  const [candidates, setCandidates] = useState<ParsedCandidate[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [exportClass, setExportClass] = useState("all");
  const [boardClass, setBoardClass] = useState("all");
  const [onlyPending, setOnlyPending] = useState(false);

  useEffect(() => {
    supabase
      .from("students")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setStudents((data as WkStudentRow[]) || []);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onPasteChange(val: string) {
    setRawText(val);
    setCandidates(val.trim() ? parseAcaOrKakaoText(val, defaultClass) : []);
  }

  async function onExcelSelect(file: File | null) {
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseExcelBuffer(buf, defaultClass);
      if (!parsed.length) {
        toast.error("인식된 학생이 없습니다. 이름과 연락처 열을 확인해 주세요.");
        return;
      }
      setCandidates(parsed);
      setRawText(`[엑셀 파일 불러옴] ${file.name} (${parsed.length}명)`);
      toast.success(`${parsed.length}명 자동 인식 완료`);
    } catch {
      toast.error("엑셀/CSV 파일 읽기에 실패했습니다.");
    }
  }

  async function saveBulk(alsoVcf: boolean) {
    if (!candidates.length || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/students/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: candidates.map((c) => ({
            ...c,
            isNewStudent: importAsNew,
            contactExported: alsoVcf,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "등록 실패");
        return;
      }
      if (alsoVcf) {
        const today = new Date().toISOString().slice(0, 10);
        const cnt = downloadVCard(candidates, `WK_ENGLISH_연락처_${candidates.length}명_${today}.vcf`);
        toast.success(`신규 ${json.addedCount}명 · 업데이트 ${json.updatedCount}명 + 연락처 ${cnt}건(.vcf) 저장됨`);
      } else {
        toast.success(`신규 ${json.addedCount}명 · 업데이트 ${json.updatedCount}명 등록 완료`);
      }
      setStudents(json.students || []);
      setCandidates([]);
      setRawText("");
    } finally {
      setSubmitting(false);
    }
  }

  async function patchOnboarding(stu: WkStudentRow, patch: Partial<OnboardingState>) {
    const nextOb: OnboardingState = { ...(stu.onboarding || {}), ...patch };
    const res = await fetch(`/api/admin/students/${stu.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ onboarding: nextOb }),
    });
    if (res.ok) {
      setStudents((prev) => prev.map((s) => (s.id === stu.id ? { ...s, onboarding: nextOb } : s)));
    }
  }

  const boardList = useMemo(() => {
    return students
      .filter((s) => (boardClass === "all" ? true : normalizeClassName(s.class_name) === boardClass))
      .filter((s) => {
        if (!onlyPending) return true;
        const ob = s.onboarding || {};
        return !ob.noticeSent || !ob.initialConsultDone || !ob.firstClassParentCallDone;
      });
  }, [students, boardClass, onlyPending]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-indigo-600" />
            <div>
              <h1 className="text-lg font-black text-slate-900">아카·카톡 일괄 등록 &amp; 연락처(.vcf) · 온보딩</h1>
              <p className="text-xs text-slate-500">
                엑셀/아카웹/매니저 카톡 Cmd+V → DB 등록 + 맥·아이폰 연락처 저장 + Step 4~6 추적
              </p>
            </div>
          </div>
          <Link href="/admin">
            <Button variant="outline" size="sm" className="gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> 홈
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* 1. 3-Second Importer */}
        <Card className="bg-white border-slate-200 rounded-2xl">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                1. 아카2000 엑셀 · 웹 표 · 매니저 카톡 3초 통합 등록
              </h2>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => { setImportAsNew(true); onPasteChange(SAMPLE_KAKAO); }}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs text-slate-600 hover:border-slate-900 cursor-pointer"
                >
                  매니저 카톡 예시
                </button>
                <button
                  type="button"
                  onClick={() => { setImportAsNew(false); onPasteChange(SAMPLE_ACA); }}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs text-slate-600 hover:border-slate-900 cursor-pointer"
                >
                  아카 웹 표 예시
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-12 gap-3">
              <div
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  onExcelSelect(e.dataTransfer.files?.[0] || null);
                }}
                className="sm:col-span-4 border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50"
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.tsv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    onExcelSelect(e.target.files?.[0] || null);
                    e.target.value = "";
                  }}
                />
                <Upload className="w-5 h-5 text-indigo-600 mb-1.5" />
                <span className="text-xs font-bold text-slate-800">아카2000 엑셀 드래그 &amp; 드롭</span>
                <span className="text-[11px] text-slate-500 mt-0.5">.xlsx / .csv (로컬 파싱)</span>
              </div>

              <div className="sm:col-span-8 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-semibold">기본 반:</span>
                    <select
                      value={defaultClass}
                      onChange={(e) => setDefaultClass(e.target.value)}
                      className="border border-slate-200 rounded-lg px-2.5 py-1 bg-white text-xs font-semibold"
                    >
                      {WK_CLASSES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.id} ({c.label})
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={importAsNew}
                      onChange={(e) => setImportAsNew(e.target.checked)}
                    />
                    신입생 (Step 4~6 온보딩 대상)
                  </label>
                </div>

                <textarea
                  rows={4}
                  value={rawText}
                  onChange={(e) => onPasteChange(e.target.value)}
                  placeholder="아카2000 웹 표를 Cmd+C → Cmd+V 하거나, 매니저님 신규 등록 카톡을 그대로 붙여넣으세요."
                  className="w-full p-3 text-xs font-mono border border-slate-200 rounded-xl focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {candidates.length > 0 && (
              <div className="border border-indigo-200 rounded-xl p-4 bg-indigo-50/30 space-y-3">
                <div className="text-xs font-bold text-indigo-900">
                  인식된 원생 {candidates.length}명 (동일 이름·반 기존 원생은 자동 업데이트)
                </div>
                <div className="overflow-x-auto bg-white rounded-lg border border-slate-200">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 px-2 text-left">이름</th>
                        <th className="py-2 px-2 text-left">반</th>
                        <th className="py-2 px-2 text-left">학생 연락처</th>
                        <th className="py-2 px-2 text-left">학부모 연락처</th>
                        <th className="py-2 px-2 text-left">메모</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {candidates.map((c) => (
                        <tr key={c.tempId}>
                          <td className="py-2 px-2 font-bold">{c.name}</td>
                          <td className="py-2 px-2">
                            <select
                              value={c.class_name}
                              onChange={(e) =>
                                setCandidates((prev) =>
                                  prev.map((x) =>
                                    x.tempId === c.tempId ? { ...x, class_name: e.target.value } : x
                                  )
                                )
                              }
                              className="border border-slate-200 rounded px-1.5 py-0.5 bg-white"
                            >
                              {WK_CLASSES.map((k) => (
                                <option key={k.id} value={k.id}>{k.id}</option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-2 font-mono">{c.student_phone || "-"}</td>
                          <td className="py-2 px-2 font-mono">{c.parent_phone || "-"}</td>
                          <td className="py-2 px-2 text-slate-600">{c.memo || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={submitting}
                    onClick={() => saveBulk(false)}
                  >
                    DB에만 등록 ({candidates.length}명)
                  </Button>
                  <Button
                    size="sm"
                    disabled={submitting}
                    onClick={() => saveBulk(true)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    DB 등록 + 맥/아이폰 연락처(.vcf) 바로 저장
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Batch vCard Download */}
        <Card className="bg-white border-slate-200 rounded-2xl">
          <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Contact className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-bold text-slate-900">
                  2. 맥북 · 아이폰 전화번호부 일괄 저장 (.vcf)
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  저장명: <strong>심학1 홍길동</strong> / <strong>심학1 홍길동 어머님</strong> ·
                  맥에서 더블클릭 → [가져오기] 시 iCloud로 아이폰 자동 동기화
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={exportClass}
                onChange={(e) => setExportClass(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold bg-white"
              >
                <option value="all">전체 ({students.length}명)</option>
                {WK_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} ({students.filter((s) => normalizeClassName(s.class_name) === c.id).length}명)
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                onClick={() => {
                  const targets = students.filter((s) =>
                    exportClass === "all" ? true : normalizeClassName(s.class_name) === exportClass
                  );
                  const cnt = downloadVCard(
                    targets,
                    `WK_ENGLISH_${exportClass}_${new Date().toISOString().slice(0, 10)}.vcf`
                  );
                  if (!cnt) toast.error("내보낼 전화번호가 없습니다.");
                  else toast.success(`연락처 ${cnt}건(.vcf) 저장 완료`);
                }}
                className="bg-slate-900 hover:bg-slate-800 text-white gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> .vcf 다운로드
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 3. Step 4~6 Onboarding Board */}
        <Card className="bg-white border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              3. 신입생 · 개강 등록 파이프라인 (Step 4 안내문자 → Step 5 초기 상담 → Step 6 학부모 상담)
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyPending((v) => !v)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                  onlyPending ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                미완료만
              </button>
              <select
                value={boardClass}
                onChange={(e) => setBoardClass(e.target.value)}
                className="border border-slate-200 rounded-lg px-2.5 py-1 text-xs bg-white"
              >
                <option value="all">전체 반</option>
                {WK_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>{c.id}</option>
                ))}
              </select>
            </div>
          </div>

          <CardContent className="p-0 divide-y divide-slate-100">
            {loading ? (
              <div className="py-10 text-center text-xs text-slate-400">불러오는 중...</div>
            ) : boardList.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">표시할 원생이 없습니다.</div>
            ) : (
              boardList.map((stu) => {
                const cls = normalizeClassName(stu.class_name);
                const ob = stu.onboarding || {};
                return (
                  <div key={stu.id} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                          {cls}
                        </span>
                        <span className="text-sm font-bold text-slate-900">{stu.name}</span>
                        {ob.isNewStudent && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-bold">
                            신입
                          </span>
                        )}
                        <span className="text-xs text-slate-500 font-mono">
                          학생 {stu.student_phone || "-"} · 모 {stu.parent_phone || "-"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          onClick={async () => {
                            await navigator.clipboard.writeText(buildStep4Message(stu.name, cls, "new"));
                            toast.success(`${stu.name} Step 4 신입생 문자 복사 완료`);
                            if (!ob.noticeSent) patchOnboarding(stu, { noticeSent: true });
                          }}
                          className="h-7 text-[11px] bg-slate-900 hover:bg-slate-800 text-white gap-1"
                        >
                          <Copy className="w-3 h-3" /> 신입 문자
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await navigator.clipboard.writeText(buildStep4Message(stu.name, cls, "existing"));
                            toast.success(`${stu.name} 기존 재원생 개강 문자 복사 완료`);
                            if (!ob.noticeSent) patchOnboarding(stu, { noticeSent: true });
                          }}
                          className="h-7 text-[11px]"
                        >
                          재원 문자
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const cnt = downloadVCard([stu], `${cls}_${stu.name}.vcf`);
                            if (!cnt) toast.error("전화번호가 없습니다.");
                            else {
                              toast.success(`${cls} ${stu.name} 연락처 저장됨`);
                              patchOnboarding(stu, { contactExported: true });
                            }
                          }}
                          className="h-7 text-[11px]"
                        >
                          .vcf
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => patchOnboarding(stu, { noticeSent: !ob.noticeSent })}
                        className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                          ob.noticeSent
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-500 border-slate-200"
                        }`}
                      >
                        {ob.noticeSent ? "✓ " : ""}Step 4 안내문자
                      </button>

                      <div className="flex items-center gap-1.5 border border-slate-200 rounded-lg px-2 py-0.5 bg-slate-50">
                        <span className="text-slate-600 font-semibold">Step 5 초기상담</span>
                        <input
                          type="text"
                          defaultValue={ob.initialConsultDate || ""}
                          onBlur={(e) => patchOnboarding(stu, { initialConsultDate: e.target.value })}
                          placeholder="12/13 17:00"
                          className="w-24 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => patchOnboarding(stu, { initialConsultDone: !ob.initialConsultDone })}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                            ob.initialConsultDone ? "bg-emerald-600 text-white" : "text-slate-500"
                          }`}
                        >
                          {ob.initialConsultDone ? "완료" : "미완료"}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          patchOnboarding(stu, {
                            firstClassParentCallDone: !ob.firstClassParentCallDone,
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                          ob.firstClassParentCallDone
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-500 border-slate-200"
                        }`}
                      >
                        {ob.firstClassParentCallDone ? "✓ " : ""}Step 6 첫수업 후 학부모상담
                      </button>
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
