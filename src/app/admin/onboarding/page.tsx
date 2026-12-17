"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Contact,
  Copy,
  Download,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { normalizeClassName, WK_CLASSES } from "@/lib/classes";
import {
  buildSmsUrl,
  buildStep4Message,
  downloadVCard,
  formatKoreanPhone,
  getSmsByteLength,
  makeStudentCode,
  OnboardingState,
  parseAcaOrKakaoText,
  ParsedCandidate,
  parseExcelBuffer,
  Step4MessageMode,
  WkStudentRow,
} from "@/lib/wk-ops";

const SAMPLE_DESK_SHORT = `표다은 심학예비고1
영어 오늘부터 수강입니다 오늘 학부모님과 학생에게 문자부탁드립니다.`;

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

type ModalTab = "new_parent" | "new_student" | "existing";

const MODAL_TABS: { id: ModalTab; label: string; sub: string }[] = [
  { id: "new_parent", label: "① 학부모용", sub: "정중 · 상세 안내" },
  { id: "new_student", label: "② 학생용", sub: "친근 · 핵심 요약" },
  { id: "existing", label: "재원생 개강", sub: "기존 반 인사" },
];

export default function AdminOnboardingPage() {
  const supabase = createClient();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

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

  // SMS Preview & Send Modal state
  const [smsStudentId, setSmsStudentId] = useState<string | null>(null);
  const [smsTab, setSmsTab] = useState<ModalTab>("new_parent");
  const [smsFirstDay, setSmsFirstDay] = useState("");
  const [smsPhone, setSmsPhone] = useState("");
  const [smsBody, setSmsBody] = useState("");
  const [smsDirty, setSmsDirty] = useState(false);
  const [savingPhone, setSavingPhone] = useState(false);

  const smsStudent = useMemo(
    () => students.find((s) => s.id === smsStudentId) || null,
    [students, smsStudentId]
  );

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

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && smsStudentId) {
        setSmsStudentId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [smsStudentId]);

  function openSmsModal(stu: WkStudentRow, tab: ModalTab) {
    const cls = normalizeClassName(stu.class_name);
    const firstDay = stu.onboarding?.firstDay || "";
    const phone =
      tab === "new_student"
        ? stu.student_phone || ""
        : stu.parent_phone || "";
    setSmsStudentId(stu.id);
    setSmsTab(tab);
    setSmsFirstDay(firstDay);
    setSmsPhone(phone);
    setSmsBody(buildStep4Message(stu.name, cls, tab as Step4MessageMode, firstDay));
    setSmsDirty(false);
  }

  function switchSmsTab(nextTab: ModalTab) {
    if (!smsStudent) return;
    const cls = normalizeClassName(smsStudent.class_name);
    const phone =
      nextTab === "new_student"
        ? smsStudent.student_phone || ""
        : smsStudent.parent_phone || "";
    setSmsTab(nextTab);
    setSmsPhone(phone);
    setSmsBody(buildStep4Message(smsStudent.name, cls, nextTab as Step4MessageMode, smsFirstDay));
    setSmsDirty(false);
  }

  function handleFirstDayChange(val: string) {
    setSmsFirstDay(val);
    if (smsStudent && !smsDirty) {
      const cls = normalizeClassName(smsStudent.class_name);
      setSmsBody(buildStep4Message(smsStudent.name, cls, smsTab as Step4MessageMode, val));
    }
  }

  function resetSmsTemplate() {
    if (!smsStudent) return;
    const cls = normalizeClassName(smsStudent.class_name);
    setSmsBody(buildStep4Message(smsStudent.name, cls, smsTab as Step4MessageMode, smsFirstDay));
    setSmsDirty(false);
  }

  function onPasteChange(val: string) {
    setRawText(val);
    setCandidates(val.trim() ? parseAcaOrKakaoText(val, defaultClass) : []);
  }

  function addManualCandidate() {
    setCandidates((prev) => [
      ...prev,
      {
        tempId: `m-${Date.now()}`,
        name: "",
        class_name: defaultClass,
        student_phone: "",
        parent_phone: "",
        student_code: "",
        first_day: "",
        memo: "",
      },
    ]);
  }

  function updateCandidate(tempId: string, patch: Partial<ParsedCandidate>) {
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.tempId !== tempId) return c;
        const next = { ...c, ...patch };
        next.student_code = makeStudentCode(next.student_phone, next.parent_phone);
        return next;
      })
    );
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
    const validCandidates = candidates
      .map((c) => ({
        ...c,
        name: c.name.trim(),
        student_phone: formatKoreanPhone(c.student_phone),
        parent_phone: formatKoreanPhone(c.parent_phone),
      }))
      .filter((c) => c.name.length > 0);

    if (!validCandidates.length || submitting) {
      if (!validCandidates.length) toast.error("학생 이름을 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/students/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: validCandidates.map((c) => ({
            ...c,
            student_code: makeStudentCode(c.student_phone, c.parent_phone),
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
        const cnt = downloadVCard(
          validCandidates,
          `WK_ENGLISH_연락처_${validCandidates.length}명_${today}.vcf`
        );
        if (cnt > 0) {
          toast.success(
            `신규 ${json.addedCount}명 · 업데이트 ${json.updatedCount}명 + 연락처 ${cnt}건(.vcf) 저장됨`
          );
        } else {
          toast.success(
            `신규 ${json.addedCount}명 · 업데이트 ${json.updatedCount}명 등록 완료 (저장할 번호 없음)`
          );
        }
      } else {
        toast.success(`신규 ${json.addedCount}명 · 업데이트 ${json.updatedCount}명 등록 완료`);
      }

      const nextList: WkStudentRow[] = json.students || [];
      setStudents(nextList);
      setCandidates([]);
      setRawText("");

      // 1명 신규 등록 시 바로 안내문자 미리보기 모달 오픈
      if (validCandidates.length === 1 && importAsNew) {
        const target = validCandidates[0];
        const found = nextList.find(
          (s) =>
            s.name === target.name &&
            normalizeClassName(s.class_name) === normalizeClassName(target.class_name)
        );
        if (found) {
          openSmsModal(found, "new_parent");
        }
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function patchStudent(
    stu: WkStudentRow,
    payload: {
      student_phone?: string;
      parent_phone?: string;
      student_code?: string;
      onboarding?: Partial<OnboardingState>;
    }
  ): Promise<boolean> {
    const body: Record<string, unknown> = {};
    if (payload.student_phone !== undefined) body.student_phone = payload.student_phone;
    if (payload.parent_phone !== undefined) body.parent_phone = payload.parent_phone;
    if (payload.student_code !== undefined) body.student_code = payload.student_code;
    const nextOb: OnboardingState | undefined = payload.onboarding
      ? { ...(stu.onboarding || {}), ...payload.onboarding }
      : undefined;
    if (nextOb) body.onboarding = nextOb;

    const res = await fetch(`/api/admin/students/${stu.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return false;

    setStudents((prev) =>
      prev.map((s) =>
        s.id === stu.id
          ? {
              ...s,
              ...(payload.student_phone !== undefined ? { student_phone: payload.student_phone || null } : {}),
              ...(payload.parent_phone !== undefined ? { parent_phone: payload.parent_phone || null } : {}),
              ...(payload.student_code !== undefined ? { student_code: payload.student_code } : {}),
              ...(nextOb ? { onboarding: nextOb } : {}),
            }
          : s
      )
    );
    return true;
  }

  async function patchOnboarding(stu: WkStudentRow, patch: Partial<OnboardingState>) {
    await patchStudent(stu, { onboarding: patch });
  }

  async function persistModalPhoneIfNeeded(stu: WkStudentRow, formattedPhone: string): Promise<boolean> {
    const isStudentTab = smsTab === "new_student";
    const currentPhone = isStudentTab ? stu.student_phone || "" : stu.parent_phone || "";
    const phoneChanged = formattedPhone !== currentPhone;
    const firstDayChanged = smsFirstDay.trim() !== (stu.onboarding?.firstDay || "");

    if (!phoneChanged && !firstDayChanged) return true;

    const patch: {
      student_phone?: string;
      parent_phone?: string;
      student_code?: string;
      onboarding?: Partial<OnboardingState>;
    } = {};

    if (phoneChanged) {
      if (isStudentTab) {
        patch.student_phone = formattedPhone;
        const last4 = formattedPhone.replace(/\D/g, "").slice(-4);
        if (last4.length === 4 && (!stu.student_phone || stu.student_code.length !== 4)) {
          patch.student_code = last4;
        }
      } else {
        patch.parent_phone = formattedPhone;
      }
    }
    if (firstDayChanged) {
      patch.onboarding = { firstDay: smsFirstDay.trim() };
    }
    return patchStudent(stu, patch);
  }

  async function handleSaveModalPhone() {
    if (!smsStudent || savingPhone) return;
    const formatted = formatKoreanPhone(smsPhone);
    setSmsPhone(formatted);
    setSavingPhone(true);
    try {
      const ok = await persistModalPhoneIfNeeded(smsStudent, formatted);
      if (ok) toast.success("연락처가 DB에 저장되었습니다.");
      else toast.error("연락처 저장에 실패했습니다.");
    } finally {
      setSavingPhone(false);
    }
  }

  function buildSentOnboardingPatch(tab: ModalTab): Partial<OnboardingState> {
    const base: Partial<OnboardingState> = {
      noticeSent: true,
      firstDay: smsFirstDay.trim(),
    };
    if (tab === "new_parent") base.parentNoticeSent = true;
    if (tab === "new_student") base.studentNoticeSent = true;
    return base;
  }

  async function handleSendViaSmsApp() {
    if (!smsStudent) return;
    const formatted = formatKoreanPhone(smsPhone);
    const digits = formatted.replace(/\D/g, "");
    if (digits.length < 10) {
      toast.error("받는 전화번호를 먼저 입력해 주세요.");
      phoneInputRef.current?.focus();
      return;
    }

    setSmsPhone(formatted);
    const isStudentTab = smsTab === "new_student";
    const currentPhone = isStudentTab ? smsStudent.student_phone || "" : smsStudent.parent_phone || "";

    const patch: {
      student_phone?: string;
      parent_phone?: string;
      student_code?: string;
      onboarding: Partial<OnboardingState>;
    } = {
      onboarding: buildSentOnboardingPatch(smsTab),
    };

    if (formatted !== currentPhone) {
      if (isStudentTab) {
        patch.student_phone = formatted;
        const last4 = digits.slice(-4);
        if (last4.length === 4 && (!smsStudent.student_phone || smsStudent.student_code.length !== 4)) {
          patch.student_code = last4;
        }
      } else {
        patch.parent_phone = formatted;
      }
    }

    const smsUrl = buildSmsUrl(formatted, smsBody);
    // Open Apple/Android Messages app first
    window.location.href = smsUrl;

    await patchStudent(smsStudent, patch);
    const targetLabel =
      smsTab === "new_parent" ? "학부모용" : smsTab === "new_student" ? "학생용" : "재원 개강";
    toast.success(`${smsStudent.name} ${targetLabel} 메시지 앱 실행 · 발송 완료 체크됨`);
  }

  async function handleCopyOnly(markSent: boolean) {
    if (!smsStudent) return;
    await navigator.clipboard.writeText(smsBody);
    if (markSent) {
      const formatted = formatKoreanPhone(smsPhone);
      await persistModalPhoneIfNeeded(smsStudent, formatted);
      await patchOnboarding(smsStudent, buildSentOnboardingPatch(smsTab));
      toast.success("문자 복사 및 발송 완료 체크됨");
    } else {
      toast.success("문자 내용이 클립보드에 복사되었습니다.");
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

  const missingPhoneCount = useMemo(
    () => candidates.filter((c) => !c.student_phone.trim() && !c.parent_phone.trim()).length,
    [candidates]
  );

  const smsBytes = useMemo(() => getSmsByteLength(smsBody), [smsBody]);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111113]">
      <header className="bg-white border-b border-[#E9EBEF] sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-[#111113]" />
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#111113]">
                아카·카톡 일괄 등록 &amp; 신규생 문자 발송 · 온보딩
              </h1>
              <p className="text-xs text-[#6B7280]">
                데스크 짧은 카톡·엑셀 Cmd+V → DB 등록 + 학부모/학생 2종 문자 1클릭 발송 + Step 4~6 추적
              </p>
            </div>
          </div>
          <Link href="/admin">
            <Button variant="outline" size="sm" className="gap-1 border-[#E9EBEF]">
              <ArrowLeft className="w-3.5 h-3.5" /> 홈
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* 1. 3-Second Importer */}
        <Card className="bg-white border-[#E9EBEF] rounded-2xl shadow-none">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#111113]">
                1. 데스크 카톡 · 아카2000 엑셀 · 웹 표 3초 통합 등록
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setImportAsNew(true);
                    onPasteChange(SAMPLE_DESK_SHORT);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-[#111113] bg-[#111113] text-white text-xs font-medium hover:bg-[#27272A] cursor-pointer"
                >
                  데스크 짧은 카톡 예시
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportAsNew(true);
                    onPasteChange(SAMPLE_KAKAO);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-[#E9EBEF] text-xs text-[#4B5563] hover:border-[#111113] cursor-pointer"
                >
                  매니저 카톡 예시
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportAsNew(false);
                    onPasteChange(SAMPLE_ACA);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-[#E9EBEF] text-xs text-[#4B5563] hover:border-[#111113] cursor-pointer"
                >
                  아카 웹 표 예시
                </button>
                <button
                  type="button"
                  onClick={addManualCandidate}
                  className="px-2.5 py-1 rounded-lg border border-[#E9EBEF] text-xs text-[#111113] font-semibold hover:border-[#111113] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> 직접 추가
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
                className="sm:col-span-4 border border-dashed border-[#D1D5DB] hover:border-[#111113] rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer bg-[#F9FAFB] transition-colors"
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
                <Upload className="w-5 h-5 text-[#111113] mb-1.5" />
                <span className="text-xs font-bold text-[#111113]">아카2000 엑셀 드래그 &amp; 드롭</span>
                <span className="text-[11px] text-[#6B7280] mt-0.5">.xlsx / .csv (로컬 파싱)</span>
              </div>

              <div className="sm:col-span-8 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[#6B7280] font-semibold">기본 반:</span>
                    <select
                      value={defaultClass}
                      onChange={(e) => setDefaultClass(e.target.value)}
                      className="border border-[#E9EBEF] rounded-lg px-2.5 py-1 bg-white text-xs font-semibold"
                    >
                      {WK_CLASSES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.id} ({c.label})
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[#374151] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={importAsNew}
                      onChange={(e) => setImportAsNew(e.target.checked)}
                    />
                    신입생 (등록 직후 문자 발송창 자동 열기)
                  </label>
                </div>

                <textarea
                  rows={4}
                  value={rawText}
                  onChange={(e) => onPasteChange(e.target.value)}
                  placeholder={`데스크 짧은 카톡(예: "표다은 심학예비고1 / 영어 오늘부터 수강입니다")이나 아카2000 표를 그대로 붙여넣으세요.\n전화번호 없이 와도 이름·반을 먼저 인식하며 아래 표에서 바로 번호를 입력할 수 있습니다.`}
                  className="w-full p-3 text-xs leading-relaxed border border-[#E9EBEF] rounded-xl focus:border-[#111113] focus:outline-none"
                />
              </div>
            </div>

            {candidates.length > 0 && (
              <div className="border border-[#E9EBEF] rounded-xl p-4 bg-[#F9FAFB] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#111113]">
                    인식된 원생 {candidates.length}명{" "}
                    <span className="font-normal text-[#6B7280]">
                      (표에서 이름·반·연락처를 바로 수정할 수 있습니다 · 동일 이름·반 기존 원생은 자동 업데이트)
                    </span>
                  </div>
                  {missingPhoneCount > 0 && (
                    <span className="px-2 py-0.5 rounded bg-[#FBF5EC] text-[#92400E] text-[11px] font-semibold">
                      번호 미입력 {missingPhoneCount}명 — 지금 입력하거나 등록 후 발송창에서 입력 가능
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto bg-white rounded-lg border border-[#E9EBEF]">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F9FAFB] border-b border-[#E9EBEF] text-[#6B7280]">
                      <tr>
                        <th className="py-2 px-2 text-left">이름</th>
                        <th className="py-2 px-2 text-left">반</th>
                        <th className="py-2 px-2 text-left">첫 등원</th>
                        <th className="py-2 px-2 text-left">학생 연락처</th>
                        <th className="py-2 px-2 text-left">학부모 연락처</th>
                        <th className="py-2 px-2 text-left">메모</th>
                        <th className="py-2 px-2 text-center w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3F4F6]">
                      {candidates.map((c) => (
                        <tr key={c.tempId}>
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              value={c.name}
                              onChange={(e) => updateCandidate(c.tempId, { name: e.target.value })}
                              placeholder="이름"
                              className="w-20 border border-[#E9EBEF] rounded px-2 py-1 text-xs font-bold focus:border-[#111113] focus:outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <select
                              value={c.class_name}
                              onChange={(e) => updateCandidate(c.tempId, { class_name: e.target.value })}
                              className="border border-[#E9EBEF] rounded px-1.5 py-1 bg-white text-xs font-semibold"
                            >
                              {WK_CLASSES.map((k) => (
                                <option key={k.id} value={k.id}>
                                  {k.id}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              value={c.first_day || ""}
                              onChange={(e) => updateCandidate(c.tempId, { first_day: e.target.value })}
                              placeholder="오늘 / 12/19"
                              className="w-24 border border-[#E9EBEF] rounded px-2 py-1 text-xs focus:border-[#111113] focus:outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="tel"
                              value={c.student_phone}
                              onChange={(e) => updateCandidate(c.tempId, { student_phone: e.target.value })}
                              onBlur={(e) =>
                                updateCandidate(c.tempId, {
                                  student_phone: formatKoreanPhone(e.target.value),
                                })
                              }
                              placeholder="010-0000-0000"
                              className={`w-32 tabular-nums border rounded px-2 py-1 text-xs focus:border-[#111113] focus:outline-none ${
                                !c.student_phone ? "border-[#FDE68A] bg-[#FFFBEB]" : "border-[#E9EBEF]"
                              }`}
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="tel"
                              value={c.parent_phone}
                              onChange={(e) => updateCandidate(c.tempId, { parent_phone: e.target.value })}
                              onBlur={(e) =>
                                updateCandidate(c.tempId, {
                                  parent_phone: formatKoreanPhone(e.target.value),
                                })
                              }
                              placeholder="010-0000-0000"
                              className={`w-32 tabular-nums border rounded px-2 py-1 text-xs focus:border-[#111113] focus:outline-none ${
                                !c.parent_phone ? "border-[#FDE68A] bg-[#FFFBEB]" : "border-[#E9EBEF]"
                              }`}
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              value={c.memo}
                              onChange={(e) => updateCandidate(c.tempId, { memo: e.target.value })}
                              placeholder="특이사항"
                              className="w-full min-w-[110px] border border-[#E9EBEF] rounded px-2 py-1 text-xs text-[#4B5563] focus:border-[#111113] focus:outline-none"
                            />
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setCandidates((prev) => prev.filter((x) => x.tempId !== c.tempId))
                              }
                              className="text-[#9CA3AF] hover:text-[#DC2626] p-1 cursor-pointer"
                              title="행 삭제"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={submitting}
                    onClick={() => saveBulk(false)}
                    className="border-[#E9EBEF]"
                  >
                    DB에만 등록 ({candidates.length}명)
                  </Button>
                  <Button
                    size="sm"
                    disabled={submitting}
                    onClick={() => saveBulk(true)}
                    className="bg-[#111113] hover:bg-[#27272A] text-white gap-1.5"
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
        <Card className="bg-white border-[#E9EBEF] rounded-2xl shadow-none">
          <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Contact className="w-5 h-5 text-[#111113] mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-bold text-[#111113]">
                  2. 맥북 · 아이폰 전화번호부 일괄 저장 (.vcf)
                </div>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  저장명: <strong>심학1 홍길동</strong> / <strong>심학1 홍길동 어머님</strong> ·
                  맥에서 더블클릭 → [가져오기] 시 iCloud로 아이폰 자동 동기화
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={exportClass}
                onChange={(e) => setExportClass(e.target.value)}
                className="border border-[#E9EBEF] rounded-lg px-3 py-2 text-xs font-semibold bg-white"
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
                className="bg-[#111113] hover:bg-[#27272A] text-white gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> .vcf 다운로드
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 3. Step 4~6 Onboarding Board */}
        <Card className="bg-white border-[#E9EBEF] rounded-2xl shadow-none overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E9EBEF] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#111113]">
                3. 신입생 · 개강 등록 파이프라인 (Step 4 학부모/학생 문자 → Step 5 초기 상담 → Step 6 학부모 상담)
              </h2>
              <p className="text-[11px] text-[#6B7280] mt-0.5">
                문자 버튼 클릭 → 미리보기·수정 확인 후 <strong>메시지 앱 1클릭 발송</strong> (발송 시 Step 4 자동 체크)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyPending((v) => !v)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                  onlyPending
                    ? "bg-[#111113] text-white border-[#111113]"
                    : "bg-white text-[#4B5563] border-[#E9EBEF]"
                }`}
              >
                미완료만
              </button>
              <select
                value={boardClass}
                onChange={(e) => setBoardClass(e.target.value)}
                className="border border-[#E9EBEF] rounded-lg px-2.5 py-1 text-xs bg-white font-semibold"
              >
                <option value="all">전체 반</option>
                {WK_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <CardContent className="p-0 divide-y divide-[#F3F4F6]">
            {loading ? (
              <div className="py-10 text-center text-xs text-[#9CA3AF]">불러오는 중...</div>
            ) : boardList.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#9CA3AF]">표시할 원생이 없습니다.</div>
            ) : (
              boardList.map((stu) => {
                const cls = normalizeClassName(stu.class_name);
                const ob = stu.onboarding || {};
                return (
                  <div key={stu.id} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111113] text-[11px] font-bold">
                          {cls}
                        </span>
                        <span className="text-sm font-bold text-[#111113]">{stu.name}</span>
                        {ob.isNewStudent && (
                          <span className="px-1.5 py-0.5 rounded bg-[#111113] text-white text-[10px] font-bold">
                            신입
                          </span>
                        )}
                        {ob.firstDay && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FBF5EC] text-[#92400E] text-[10px] font-semibold">
                            첫등원 {ob.firstDay}
                          </span>
                        )}
                        <span className="text-xs text-[#6B7280] tabular-nums">
                          학생 {stu.student_phone || "미입력"} · 모 {stu.parent_phone || "미입력"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          onClick={() => openSmsModal(stu, "new_parent")}
                          className={`h-7 text-[11px] gap-1 ${
                            ob.parentNoticeSent
                              ? "bg-[#EDF5F1] text-[#166534] hover:bg-[#DCFCE7] border border-[#BBF7D0]"
                              : "bg-[#111113] hover:bg-[#27272A] text-white"
                          }`}
                        >
                          {ob.parentNoticeSent ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <MessageSquare className="w-3 h-3" />
                          )}
                          학부모 문자
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openSmsModal(stu, "new_student")}
                          className={`h-7 text-[11px] gap-1 ${
                            ob.studentNoticeSent
                              ? "bg-[#EDF5F1] text-[#166534] border-[#BBF7D0] hover:bg-[#DCFCE7]"
                              : "border-[#111113] text-[#111113] hover:bg-[#F3F4F6]"
                          }`}
                        >
                          {ob.studentNoticeSent ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <MessageSquare className="w-3 h-3" />
                          )}
                          학생 문자
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openSmsModal(stu, "existing")}
                          className="h-7 text-[11px] border-[#E9EBEF] text-[#4B5563]"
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
                          className="h-7 text-[11px] border-[#E9EBEF] text-[#4B5563]"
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
                            ? "bg-[#111113] text-white border-[#111113]"
                            : "bg-white text-[#6B7280] border-[#E9EBEF]"
                        }`}
                      >
                        {ob.noticeSent ? "✓ " : ""}Step 4 안내문자
                        {(ob.parentNoticeSent || ob.studentNoticeSent) && (
                          <span className="ml-1 opacity-80">
                            ({[ob.parentNoticeSent ? "모" : "", ob.studentNoticeSent ? "학" : ""].filter(Boolean).join("·")})
                          </span>
                        )}
                      </button>

                      <div className="flex items-center gap-1.5 border border-[#E9EBEF] rounded-lg px-2 py-0.5 bg-[#F9FAFB]">
                        <span className="text-[#4B5563] font-semibold">Step 5 초기상담</span>
                        <input
                          type="text"
                          defaultValue={ob.initialConsultDate || ""}
                          onBlur={(e) => patchOnboarding(stu, { initialConsultDate: e.target.value })}
                          placeholder="12/18 17:00"
                          className="w-24 bg-white border border-[#E9EBEF] rounded px-1.5 py-0.5 text-[11px] tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            patchOnboarding(stu, { initialConsultDone: !ob.initialConsultDone })
                          }
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                            ob.initialConsultDone ? "bg-[#166534] text-white" : "text-[#6B7280]"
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
                            ? "bg-[#111113] text-white border-[#111113]"
                            : "bg-white text-[#6B7280] border-[#E9EBEF]"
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

      {/* SMS Preview · Edit · 1-Click Send Modal */}
      {smsStudent && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setSmsStudentId(null)}
        >
          <div
            className="bg-white border border-[#E9EBEF] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[#E9EBEF] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#111113] text-white text-[11px] font-bold">
                  {normalizeClassName(smsStudent.class_name)}
                </span>
                <h3 className="text-sm font-extrabold text-[#111113]">
                  {smsStudent.name} — 신규 안내문자 미리보기 · 발송
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSmsStudentId(null)}
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111113] hover:bg-[#F3F4F6] cursor-pointer"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3-Tab Switcher */}
            <div className="px-5 pt-3 border-b border-[#E9EBEF] flex gap-1.5 bg-[#F9FAFB]">
              {MODAL_TABS.map((t) => {
                const active = smsTab === t.id;
                const sent =
                  (t.id === "new_parent" && smsStudent.onboarding?.parentNoticeSent) ||
                  (t.id === "new_student" && smsStudent.onboarding?.studentNoticeSent);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => switchSmsTab(t.id)}
                    className={`px-3 py-2 text-xs rounded-t-lg border-x border-t -mb-px transition-colors flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? "bg-white border-[#E9EBEF] text-[#111113] font-bold"
                        : "bg-transparent border-transparent text-[#6B7280] hover:text-[#111113]"
                    }`}
                  >
                    <span>{t.label}</span>
                    <span className="hidden sm:inline text-[10px] opacity-70">{t.sub}</span>
                    {sent && (
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#EDF5F1] text-[#166534]">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-3 overflow-y-auto flex-1">
              {/* Recipient phone & first day row */}
              <div className="grid sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-7 space-y-1">
                  <label className="text-[11px] font-bold text-[#374151] block">
                    {smsTab === "new_student" ? "학생 연락처 (받는 번호)" : "학부모 연락처 (받는 번호)"}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      ref={phoneInputRef}
                      type="tel"
                      value={smsPhone}
                      onChange={(e) => setSmsPhone(e.target.value)}
                      onBlur={(e) => setSmsPhone(formatKoreanPhone(e.target.value))}
                      placeholder="010-0000-0000 입력"
                      className={`flex-1 tabular-nums border rounded-lg px-3 py-1.5 text-xs focus:border-[#111113] focus:outline-none ${
                        !smsPhone.trim() ? "border-[#F59E0B] bg-[#FFFBEB]" : "border-[#E9EBEF]"
                      }`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={savingPhone}
                      onClick={handleSaveModalPhone}
                      className="h-8 text-[11px] border-[#E9EBEF] shrink-0"
                    >
                      번호 DB 저장
                    </Button>
                  </div>
                </div>

                <div className="sm:col-span-5 space-y-1">
                  <label className="text-[11px] font-bold text-[#374151] block">
                    첫 등원일 (선택 · 문구 자동 반영)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={smsFirstDay}
                      onChange={(e) => handleFirstDayChange(e.target.value)}
                      placeholder="예: 오늘 / 12/19(토)"
                      className="flex-1 border border-[#E9EBEF] rounded-lg px-2.5 py-1.5 text-xs focus:border-[#111113] focus:outline-none"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={resetSmsTemplate}
                      title="원본 템플릿으로 되돌리기"
                      className="h-8 px-2 text-[11px] border-[#E9EBEF] shrink-0 gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> 초기화
                    </Button>
                  </div>
                </div>
              </div>

              {/* Message editor */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#374151]">
                    문자 본문 (발송 전 자유롭게 수정 가능)
                  </span>
                  <span className="text-[#6B7280] tabular-nums">
                    {smsBody.length}자 · 약 {smsBytes.toLocaleString()} bytes ({smsBytes <= 90 ? "SMS" : "LMS"})
                  </span>
                </div>
                <textarea
                  rows={14}
                  value={smsBody}
                  onChange={(e) => {
                    setSmsBody(e.target.value);
                    setSmsDirty(true);
                  }}
                  className="w-full p-3.5 text-xs leading-relaxed border border-[#E9EBEF] rounded-xl focus:border-[#111113] focus:outline-none bg-[#FAFAFB] focus:bg-white"
                />
              </div>

              {/* Quick switch banner between Parent <-> Student */}
              {smsTab === "new_parent" && !smsStudent.onboarding?.studentNoticeSent && (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F9FAFB] border border-[#E9EBEF] text-[11px]">
                  <span className="text-[#4B5563]">
                    학부모님 발송 후 바로 <strong>② 학생용 문자</strong>도 보내시겠습니까?
                  </span>
                  <button
                    type="button"
                    onClick={() => switchSmsTab("new_student")}
                    className="font-bold text-[#111113] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    학생용으로 전환 <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}

              {smsTab === "new_student" && !smsStudent.onboarding?.parentNoticeSent && (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F9FAFB] border border-[#E9EBEF] text-[11px]">
                  <span className="text-[#4B5563]">
                    <strong>① 학부모용 문자</strong>가 아직 미발송 상태입니다.
                  </span>
                  <button
                    type="button"
                    onClick={() => switchSmsTab("new_parent")}
                    className="font-bold text-[#111113] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    학부모용으로 전환 <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}

              <p className="text-[11px] text-[#6B7280]">
                ※ <strong>메시지 앱으로 발송</strong>을 누르면 맥북·아이폰 기본 [메시지] 앱이 열리며 받는 번호와 본문이 자동 입력되고, Step 4 안내문자가 자동 완료 처리됩니다.
              </p>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-[#E9EBEF] bg-[#F9FAFB] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopyOnly(false)}
                  className="text-xs border-[#E9EBEF] bg-white gap-1"
                >
                  <Copy className="w-3.5 h-3.5" /> 복사만
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopyOnly(true)}
                  className="text-xs border-[#E9EBEF] bg-white gap-1"
                >
                  <Check className="w-3.5 h-3.5" /> 복사 + 완료 체크
                </Button>
              </div>

              <Button
                type="button"
                size="sm"
                onClick={handleSendViaSmsApp}
                className="bg-[#111113] hover:bg-[#27272A] text-white text-xs font-bold gap-1.5 px-4"
              >
                <Send className="w-3.5 h-3.5" />
                메시지 앱으로 발송 (1클릭)
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
