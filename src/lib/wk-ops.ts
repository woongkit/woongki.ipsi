import * as XLSX from "xlsx";
import { getClassDef, normalizeClassName, WK_CLASSES } from "./classes";

export type AttendanceStatus = "present" | "late" | "absent" | "early_leave";
export type HomeworkStatus = "done" | "partial" | "missing";
export type ClinicGrade = "A" | "B" | "C";

export interface DailyRecord {
  id: string;
  student_id: string;
  class_name: string;
  record_date: string; // YYYY-MM-DD
  week_label: string;  // e.g. '12월 3주차'
  attendance: AttendanceStatus;
  vocab_score: number; // 0~100
  homework_status: HomeworkStatus;
  clinic_grade: ClinicGrade;
  retest_required: boolean;
  retest_score: number | null;
  retest_completed: boolean;
  retest_reason: string;
  weekend_summon: boolean;
  weekend_completed: boolean;
  memo: string;
  updated_at?: string;
}

export interface OnboardingState {
  isNewStudent?: boolean;
  noticeSent?: boolean;
  parentNoticeSent?: boolean;
  studentNoticeSent?: boolean;
  firstDay?: string;
  initialConsultDate?: string;
  initialConsultDone?: boolean;
  initialConsultMemo?: string;
  firstClassParentCallDone?: boolean;
  contactExported?: boolean;
}

export interface WkStudentRow {
  id: string;
  name: string;
  student_code: string;
  class_name: string | null;
  student_phone?: string | null;
  parent_phone?: string | null;
  parent_email?: string | null;
  tuition?: number | null;
  memo?: string | null;
  onboarding?: OnboardingState | null;
  created_at?: string;
}

export interface ParsedCandidate {
  tempId: string;
  name: string;
  class_name: string;
  student_phone: string;
  parent_phone: string;
  student_code: string;
  first_day?: string;
  memo: string;
}

export const ATTENDANCE_META: Record<
  AttendanceStatus,
  { label: string; activeCls: string; badgeCls: string }
> = {
  present: {
    label: "출석",
    activeCls: "bg-slate-900 text-white border-slate-900",
    badgeCls: "bg-slate-100 text-slate-800 border-slate-200",
  },
  late: {
    label: "지각",
    activeCls: "bg-amber-500 text-white border-amber-500",
    badgeCls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  absent: {
    label: "결석",
    activeCls: "bg-rose-600 text-white border-rose-600",
    badgeCls: "bg-rose-50 text-rose-700 border-rose-200",
  },
  early_leave: {
    label: "조퇴",
    activeCls: "bg-blue-600 text-white border-blue-600",
    badgeCls: "bg-blue-50 text-blue-700 border-blue-200",
  },
};

export const HOMEWORK_META: Record<HomeworkStatus, { label: string; badgeCls: string }> = {
  done: { label: "완료", badgeCls: "bg-slate-50 text-slate-800 border-slate-200" },
  partial: { label: "미흡", badgeCls: "bg-amber-50 text-amber-700 border-amber-200" },
  missing: { label: "미제출", badgeCls: "bg-rose-50 text-rose-700 border-rose-200" },
};

export const CLINIC_GRADE_META: Record<
  ClinicGrade,
  { label: string; desc: string; badgeCls: string }
> = {
  A: { label: "A", desc: "우수", badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  B: { label: "B", desc: "양호", badgeCls: "bg-slate-100 text-slate-800 border-slate-200" },
  C: { label: "C", desc: "미흡·보충", badgeCls: "bg-rose-50 text-rose-700 border-rose-200" },
};

export function formatKoreanPhone(raw?: string | null): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("01")) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10 && digits.startsWith("01")) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return (raw || "").trim();
}

export function extractPhones(text: string): string[] {
  const matches = text.match(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g) || [];
  return Array.from(new Set(matches.map(formatKoreanPhone)));
}

const SKIP_WORDS = new Set([
  "이름", "성명", "학생명", "원생명", "학생", "학부모", "학부모님", "어머님", "아버님", "보호자",
  "심학고", "교하고", "예비고", "신규", "신규생", "재원생", "등록", "연락처", "휴대폰", "전화번호",
  "상담", "안내", "공유", "비고", "메모", "재원", "수강", "영어", "학년", "오늘", "내일", "모레",
  "오늘부터", "내일부터", "문자", "부탁", "선생님", "완료", "등원", "첫수업", "첫등원", "연락",
  "전화", "수강생", "입학", "학원", "데스크", "매니저", "강사",
]);

function isKoreanName(token: string): boolean {
  const t = token.replace(/[^가-힣]/g, "");
  if (t.length < 2 || t.length > 4) return false;
  if (SKIP_WORDS.has(t)) return false;
  if (/^(심학|교하|예비|고등|중등|어머|아버|학부|학생|영어|수학|신규|오늘|내일|수강|문자|부탁|공유)/.test(t)) {
    return false;
  }
  return true;
}

export function makeStudentCode(studentPhone: string, parentPhone: string): string {
  const sDigits = (studentPhone || "").replace(/\D/g, "");
  if (sDigits.length >= 4) return sDigits.slice(-4);
  const pDigits = (parentPhone || "").replace(/\D/g, "");
  if (pDigits.length >= 4) return pDigits.slice(-4);
  return "";
}

function extractFirstDay(text: string): string {
  const dateMatch = text.match(/(\d{1,2}\s*[/.월]\s*\d{1,2}일?(\s*\([월화수목금토일]\))?)/);
  if (dateMatch) return dateMatch[1].replace(/\s+/g, "");
  if (text.includes("오늘")) return "오늘";
  if (text.includes("내일")) return "내일";
  return "";
}

function extractNameFromFirstLine(line: string): string {
  const stripped = line
    .replace(/심학고?\s*예비고?\s*[123]/g, " ")
    .replace(/교하고?\s*예비고?\s*[123]/g, " ")
    .replace(/심학[123]|교하[123]/g, " ")
    .replace(/예비고[123]|고[123]/g, " ")
    .replace(/신규생?|재원생?|학생|영어|수강|등록|오늘부터|내일부터|오늘|내일/g, " ")
    .trim();
  const tok = stripped.split(/[\s,/|:：()[\]]+/).find(isKoreanName);
  return tok ? tok.replace(/[^가-힣]/g, "") : "";
}

function hasClassHint(text: string): boolean {
  return /(심학|교하|예비고|고[123]|gyoha)/i.test(text);
}

export function parseAcaOrKakaoText(
  rawText: string,
  defaultClass = "심학1"
): ParsedCandidate[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const hasTabs = lines.some((l) => l.includes("\t"));
  const commaRows = lines.filter((l) => l.split(",").length >= 2);
  const isTabular = hasTabs || (commaRows.length >= 2 && !lines.some((l) => /^이름\s*[:：]/.test(l)));

  if (isTabular) {
    const matrix = lines.map((l) => (hasTabs ? l.split("\t") : l.split(",")).map((c) => c.trim()));
    const hasHeader = /(이름|학생명|성명|원생명|연락처|휴대폰|학부모|보호자|수강반)/.test(
      matrix[0].join(" ")
    );
    let nameIdx = -1, sPhoneIdx = -1, pPhoneIdx = -1, clsIdx = -1, schIdx = -1, grdIdx = -1, memoIdx = -1;
    if (hasHeader) {
      matrix[0].forEach((h, i) => {
        const k = h.replace(/\s+/g, "");
        if (nameIdx === -1 && /(이름|학생명|성명|원생명)/.test(k)) nameIdx = i;
        else if (/(학부모|보호자|어머니|어머님|부모|모연락|모HP|모휴대)/.test(k)) pPhoneIdx = i;
        else if (/(학생연락|학생HP|학생휴대|원생연락|원생HP|본인|휴대폰|연락처|전화)/.test(k)) {
          if (sPhoneIdx === -1) sPhoneIdx = i;
          else if (pPhoneIdx === -1) pPhoneIdx = i;
        } else if (/(수강반|반명|클래스|^반$)/.test(k)) clsIdx = i;
        else if (/학교/.test(k)) schIdx = i;
        else if (/학년/.test(k)) grdIdx = i;
        else if (/(메모|비고|특이사항)/.test(k)) memoIdx = i;
      });
    }
    const rows = hasHeader ? matrix.slice(1) : matrix;
    const out: ParsedCandidate[] = [];
    rows.forEach((cols, idx) => {
      const joined = cols.join(" ");
      let name = nameIdx >= 0 ? (cols[nameIdx] || "").trim() : "";
      let sPhone = sPhoneIdx >= 0 ? formatKoreanPhone(cols[sPhoneIdx]) : "";
      let pPhone = pPhoneIdx >= 0 ? formatKoreanPhone(cols[pPhoneIdx]) : "";
      const classHint = [clsIdx >= 0 ? cols[clsIdx] : "", schIdx >= 0 ? cols[schIdx] : "", grdIdx >= 0 ? cols[grdIdx] : ""].filter(Boolean).join(" ");
      const memo = memoIdx >= 0 ? (cols[memoIdx] || "").trim() : "";

      if (!name) {
        const found = cols.find((c) => isKoreanName(c));
        if (found) name = found.replace(/[^가-힣]/g, "");
      }
      if (!sPhone && !pPhone) {
        const phones = extractPhones(joined);
        if (phones.length >= 2) { sPhone = phones[0]; pPhone = phones[1]; }
        else if (phones.length === 1) { pPhone = phones[0]; }
      } else if (sPhone && !pPhone) {
        const other = extractPhones(joined).find((p) => p !== sPhone);
        if (other) pPhone = other;
      }

      const class_name = normalizeClassName(classHint || joined, defaultClass);
      if (name && (sPhone || pPhone || (hasHeader && nameIdx >= 0))) {
        out.push({
          tempId: `c-${Date.now()}-${idx}`,
          name,
          class_name,
          student_phone: sPhone,
          parent_phone: pPhone,
          student_code: makeStudentCode(sPhone, pPhone),
          first_day: extractFirstDay(joined),
          memo,
        });
      }
    });
    if (out.length > 0) return out;
  }

  // Freeform KakaoTalk block (full manager notice OR short desk notice without phone numbers)
  const blankSplitBlocks = trimmed.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const nameLabels = trimmed.match(/(?:이름|학생명|성명|원생)\s*[:：]/g) || [];
  let effective: string[];
  if (nameLabels.length > 1) {
    effective = blankSplitBlocks;
  } else if (
    blankSplitBlocks.length === 1 &&
    lines.length >= 2 &&
    lines.every((l) => Boolean(extractNameFromFirstLine(l)) && hasClassHint(l))
  ) {
    // Multiple short one-line desk notices pasted together (e.g. "표다은 심학예비고1\n김민수 교하예비고1")
    effective = lines;
  } else if (blankSplitBlocks.length > 1 && blankSplitBlocks.every((b) => Boolean(extractNameFromFirstLine(b.split(/\r?\n/)[0] || "")))) {
    effective = blankSplitBlocks;
  } else {
    effective = [trimmed];
  }

  const out: ParsedCandidate[] = [];

  effective.forEach((block, idx) => {
    const blockLines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const firstLine = blockLines[0] || "";
    let name = "";

    const labeled = block.match(/(?:이름|학생명|성명|원생명?)\s*[:：]\s*([가-힣]{2,4})/);
    if (labeled?.[1]) {
      name = labeled[1].trim();
    } else {
      const fromFirst = extractNameFromFirstLine(firstLine);
      if (fromFirst) {
        name = fromFirst;
      } else {
        const stuMatch = block.match(/([가-힣]{2,4})\s*학생/);
        if (stuMatch?.[1] && isKoreanName(stuMatch[1])) {
          name = stuMatch[1];
        } else {
          const tok = block.split(/[\s,/|:：()[\]]+/).find(isKoreanName);
          if (tok) name = tok.replace(/[^가-힣]/g, "");
        }
      }
    }

    let sPhone = "";
    let pPhone = "";
    for (const line of blockLines) {
      const phones = extractPhones(line);
      if (!phones.length) continue;
      if (/(학부모|어머|어머니|어머님|모|보호자|아버|부모)/.test(line) && !/(학생|본인)/.test(line)) {
        pPhone = phones[0];
      } else if (/(학생|본인|아이)/.test(line) && !/(학부모|어머|모|보호자)/.test(line)) {
        sPhone = phones[0];
      }
    }
    const allPhones = extractPhones(block);
    if (!sPhone && !pPhone) {
      if (allPhones.length >= 2) { sPhone = allPhones[0]; pPhone = allPhones[1]; }
      else if (allPhones.length === 1) pPhone = allPhones[0];
    } else if (!pPhone) {
      pPhone = allPhones.find((p) => p !== sPhone) || "";
    } else if (!sPhone) {
      sPhone = allPhones.find((p) => p !== pPhone) || "";
    }

    const memoMatch = block.match(/(?:메모|비고|특이사항|참고)\s*[:：]\s*(.+)/);
    const first_day = extractFirstDay(block);
    const class_name = normalizeClassName(block, defaultClass);

    if (name) {
      out.push({
        tempId: `k-${Date.now()}-${idx}`,
        name,
        class_name,
        student_phone: sPhone,
        parent_phone: pPhone,
        student_code: makeStudentCode(sPhone, pPhone),
        first_day,
        memo: memoMatch?.[1]?.trim() || "",
      });
    }
  });
  return out;
}

export function parseExcelBuffer(buf: ArrayBuffer, defaultClass = "심학1"): ParsedCandidate[] {
  const wb = XLSX.read(buf, { type: "array" });
  const name = wb.SheetNames[0];
  if (!name) return [];
  const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[name], { header: 1, defval: "" });
  const tsv = rows
    .filter((r) => Array.isArray(r) && r.some((c) => String(c ?? "").trim() !== ""))
    .map((r) => r.map((c) => String(c ?? "").replace(/\r?\n/g, " ").trim()).join("\t"))
    .join("\n");
  return parseAcaOrKakaoText(tsv, defaultClass);
}

function escVcf(s: string): string {
  return (s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

export function downloadVCard(
  entries: { name: string; class_name?: string | null; student_phone?: string | null; parent_phone?: string | null; memo?: string | null }[],
  filename: string
): number {
  const blocks: string[] = [];
  for (const item of entries) {
    const cls = normalizeClassName(item.class_name);
    const note = [`입시는이쌤 WK ENGLISH (${cls})`, item.memo ? `메모: ${item.memo}` : ""].filter(Boolean).join(" / ");
    const sp = formatKoreanPhone(item.student_phone);
    const pp = formatKoreanPhone(item.parent_phone);

    if (sp) {
      const fn = `${cls} ${item.name}`;
      blocks.push(
        [
          "BEGIN:VCARD",
          "VERSION:3.0",
          `FN;CHARSET=UTF-8:${escVcf(fn)}`,
          `N;CHARSET=UTF-8:${escVcf(fn)};;;;`,
          `ORG;CHARSET=UTF-8:입시는이쌤 WK ENGLISH;${escVcf(cls)}`,
          `TEL;TYPE=CELL,VOICE:${sp}`,
          `NOTE;CHARSET=UTF-8:${escVcf(`${note} [학생]`)}`,
          `CATEGORIES;CHARSET=UTF-8:입시는이쌤,${escVcf(cls)}`,
          "END:VCARD",
        ].join("\r\n")
      );
    }
    if (pp) {
      const fn = `${cls} ${item.name} 어머님`;
      blocks.push(
        [
          "BEGIN:VCARD",
          "VERSION:3.0",
          `FN;CHARSET=UTF-8:${escVcf(fn)}`,
          `N;CHARSET=UTF-8:${escVcf(fn)};;;;`,
          `ORG;CHARSET=UTF-8:입시는이쌤 WK ENGLISH;${escVcf(cls)}`,
          `TEL;TYPE=CELL,VOICE:${pp}`,
          `NOTE;CHARSET=UTF-8:${escVcf(`${note} [학부모]`)}`,
          `CATEGORIES;CHARSET=UTF-8:입시는이쌤,${escVcf(cls)}`,
          "END:VCARD",
        ].join("\r\n")
      );
    }
  }
  if (blocks.length === 0) return 0;
  const blob = new Blob([blocks.join("\r\n") + "\r\n"], { type: "text/vcard;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".vcf") ? filename : `${filename}.vcf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return blocks.length;
}

export function getMonthlyAttendanceCount(
  studentId: string,
  records: DailyRecord[],
  yearMonth: string
): { attended: number; late: number; absent: number; earlyLeave: number; total: number } {
  const mine = records.filter((r) => r.student_id === studentId && r.record_date.startsWith(yearMonth));
  let attended = 0, late = 0, absent = 0, earlyLeave = 0;
  for (const r of mine) {
    if (r.attendance === "present") attended += 1;
    else if (r.attendance === "late") { attended += 1; late += 1; }
    else if (r.attendance === "early_leave") { attended += 1; earlyLeave += 1; }
    else if (r.attendance === "absent") absent += 1;
  }
  return { attended, late, absent, earlyLeave, total: mine.length };
}

export function buildAutoWeeklyFeedback(params: {
  studentName: string;
  className: string;
  weekLabel: string;
  records: DailyRecord[];
}): {
  attitude: string;
  diagnosis: string;
  prescription: string;
  fullKakaoText: string;
  latest: DailyRecord | null;
} {
  const { studentName, className, weekLabel, records } = params;
  const sorted = [...records].sort((a, b) => b.record_date.localeCompare(a.record_date));
  const rec = sorted.find((r) => r.week_label === weekLabel) || sorted[0] || null;
  const ym = rec ? rec.record_date.slice(0, 7) : new Date().toISOString().slice(0, 7);
  const mNum = Number(ym.split("-")[1] || 12);
  const mStats = rec
    ? getMonthlyAttendanceCount(rec.student_id, sorted, ym)
    : { attended: 0, late: 0, absent: 0, earlyLeave: 0, total: 0 };

  if (!rec) {
    return {
      attitude: `${studentName} 학생의 ${weekLabel} 출결 기록이 아직 입력되지 않았습니다.`,
      diagnosis: "단어·과제·클리닉 기록 저장 시 자동으로 생성됩니다.",
      prescription: "기록 동기화 후 처방 멘트가 표시됩니다.",
      fullKakaoText: "",
      latest: null,
    };
  }

  const attParts: string[] = [];
  if (rec.attendance === "present") {
    attParts.push(`${studentName} 학생은 ${weekLabel} 정규 수업에 정상 출석하였습니다(${mNum}월 누적 ${mStats.attended}회 출석).`);
  } else if (rec.attendance === "late") {
    attParts.push(`${studentName} 학생은 ${weekLabel} 수업에 지각 등원하였습니다(${mNum}월 누적 ${mStats.attended}회 출석).`);
  } else if (rec.attendance === "early_leave") {
    attParts.push(`${studentName} 학생은 ${weekLabel} 수업 중 조퇴하였습니다(${mNum}월 누적 ${mStats.attended}회 출석). 후반부 진도는 복습 영상으로 보완하도록 안내했습니다.`);
  } else {
    attParts.push(`${studentName} 학생은 ${weekLabel} 정규 수업에 결석하였습니다(${mNum}월 누적 ${mStats.attended}회 출석). 복습 영상 시청 및 보충 일정을 안내하고 있습니다.`);
  }
  if (rec.homework_status === "done") attParts.push("주간 과제는 성실히 완료했습니다.");
  else if (rec.homework_status === "partial") attParts.push("주간 과제는 일부 미흡하여 현장에서 보완 점검했습니다.");
  else attParts.push("주간 과제가 미제출 상태여서 추가 보충을 통해 마무리하도록 지도했습니다.");

  const diagParts: string[] = [];
  if (rec.attendance !== "absent") {
    if (rec.vocab_score >= 90) {
      diagParts.push(`단어 테스트는 100점 만점에 ${rec.vocab_score}점으로 1차 통과(90점 기준)했습니다.`);
    } else if (rec.retest_completed) {
      if (rec.retest_score !== null && rec.retest_score >= 90) {
        diagParts.push(`1차 단어 테스트 ${rec.vocab_score}점으로 재시험을 진행하여 ${rec.retest_score}점으로 통과 완료했습니다.`);
      } else {
        const reason = rec.retest_reason?.trim() ? ` (${rec.retest_reason.trim()})` : " (오답 집중 정리로 보완)";
        diagParts.push(`1차 단어 테스트 ${rec.vocab_score}점으로 재시험(${rec.retest_score ?? "-"}점) 및 보완 조치${reason}를 마치고 완료 처리했습니다.`);
      }
    } else {
      diagParts.push(`1차 단어 테스트가 ${rec.vocab_score}점(90점 미만)으로 단어 재시험 대상이며 현재 미완료 상태입니다.`);
    }
  }

  if (rec.clinic_grade === "A") diagParts.push("영역별 클리닉 성취도는 [A등급 · 우수]으로 핵심 구문·독해 포인트를 정확히 소화했습니다.");
  else if (rec.clinic_grade === "B") diagParts.push("영역별 클리닉 성취도는 [B등급 · 양호]으로 기본 이해는 안정적이며 오답 근거 확인 정확도를 더 높이고 있습니다.");
  else diagParts.push("영역별 클리닉 성취도가 [C등급 · 미흡]으로 취약 문항에 대한 추가 보충 점검이 필요합니다.");

  if (rec.memo?.trim()) diagParts.push(`현장 클리닉 메모: ${rec.memo.trim()}`);

  const needsMakeup =
    rec.weekend_summon ||
    rec.clinic_grade === "C" ||
    rec.homework_status !== "done" ||
    (rec.retest_required && !rec.retest_completed) ||
    rec.attendance === "absent";

  const prescParts: string[] = [];
  if (needsMakeup) {
    if (rec.weekend_completed) {
      prescParts.push("이번 주 미흡 항목은 추가 보충 클리닉을 통해 모두 마무리 완료했습니다.");
    } else {
      prescParts.push("금요일 또는 토요일 오전 추가 의무 클리닉에서 미흡 항목을 완벽히 마무리한 뒤 귀가하도록 지도하겠습니다.");
    }
  } else {
    prescParts.push("현재 매우 안정적인 페이스입니다. 다음 주에도 누적 단어 90점 이상과 고난도 변형 문항 정확도를 유지하겠습니다.");
  }
  prescParts.push("가정에서는 매일 15분씩 단어장 당일 범위 회독 여부만 가볍게 챙겨주시면 큰 도움이 됩니다.");

  const attitude = attParts.join(" ");
  const diagnosis = diagParts.join(" ");
  const prescription = prescParts.join(" ");

  const vocabLine =
    rec.vocab_score >= 90
      ? `${rec.vocab_score}점 (1차 통과)`
      : rec.retest_completed
      ? `1차 ${rec.vocab_score}점 → 재시 ${rec.retest_score ?? "-"}점 완료${rec.retest_reason ? ` (${rec.retest_reason})` : ""}`
      : `1차 ${rec.vocab_score}점 (재시 미완료)`;

  const fullKakaoText = [
    `[입시는이쌤 · WK ENGLISH] ${studentName} 학생 ${weekLabel} 클리닉 피드백`,
    ``,
    `■ ${weekLabel} 학습 현황 (${className})`,
    `• 출결: ${ATTENDANCE_META[rec.attendance].label} (${mNum}월 누적 ${mStats.attended}회 출석)`,
    `• 단어: ${vocabLine}`,
    `• 과제: ${HOMEWORK_META[rec.homework_status].label} / 클리닉: ${rec.clinic_grade}등급 (${CLINIC_GRADE_META[rec.clinic_grade].desc})`,
    ``,
    `■ 담당 강사 클리닉 피드백`,
    `1. 출결 & 학습 태도`,
    attitude,
    ``,
    `2. 단어 · 클리닉 정밀 진단`,
    diagnosis,
    ``,
    `3. 다음 주 처방 & 가정 협조`,
    prescription,
    ``,
    `입시는이쌤 영어 강사 김웅기 드림`,
  ].join("\n");

  return { attitude, diagnosis, prescription, fullKakaoText, latest: rec };
}

interface OnboardingClassTemplate {
  fullLabel: string;
  regularSchedule: string;
  clinicSchedule: string;
  extraClinic: string;
  parentTextbooks: string;
  studentTextbooks: string;
}

const ONBOARDING_TEMPLATES: Record<string, OnboardingClassTemplate> = {
  심학1: {
    fullLabel: "심학고 예비고1",
    regularSchedule: "매주 화 / 목 18:00 ~ 20:00",
    clinicSchedule: "화 · 목 정규 수업 연계 클리닉 (상세 시간 첫 등원 시 안내)",
    extraClinic: "매주 금요일 / 토요일 오전 (주중 학습 미흡 학생에 한해 참석)",
    parentTextbooks:
      "시중 교재인 「어법끝 START (쎄듀)」, 「워드마스터 수능 2000 (이투스북)」과 함께 강사 자체 제작 교재(독해·서술형)로 진행합니다.\n자체 제작 교재는 학원에서 준비하여 배부할 예정이므로, 시중 교재 2권은 첫 등원하는 날(또는 구매 가능 시 바로) 개별 구매하여 지참해 주시면 됩니다.",
    studentTextbooks:
      "• 개별 구매: 어법끝 START (쎄듀), 워드마스터 수능 2000 (이투스북)\n• 학원 배부: 자체 제작 독해·서술형 교재 (첫날 학원에서 나눠드립니다)",
  },
  교하1: {
    fullLabel: "교하고 예비고1",
    regularSchedule: "매주 수 20:00 ~ 22:00 / 토 13:00 ~ 15:00",
    clinicSchedule: "수 · 토 정규 수업 연계 클리닉 (상세 시간 첫 등원 시 안내)",
    extraClinic: "매주 금요일 / 토요일 오전 (주중 학습 미흡 학생에 한해 참석)",
    parentTextbooks:
      "시중 교재인 「어법끝 START (쎄듀)」, 「워드마스터 수능 2000 (이투스북)」과 함께 강사 자체 제작 교재(독해·서술형)로 진행합니다.\n자체 제작 교재는 학원에서 준비하여 배부할 예정이므로, 시중 교재 2권은 첫 등원하는 날(또는 구매 가능 시 바로) 개별 구매하여 지참해 주시면 됩니다.",
    studentTextbooks:
      "• 개별 구매: 어법끝 START (쎄듀), 워드마스터 수능 2000 (이투스북)\n• 학원 배부: 자체 제작 독해·서술형 교재 (첫날 학원에서 나눠드립니다)",
  },
  심학2: {
    fullLabel: "심학고 예비고2",
    regularSchedule: "매주 월 / 수 18:00 ~ 20:00",
    clinicSchedule: "매주 월 / 수 20:00 ~ 22:00 (수업 후 진행)",
    extraClinic: "매주 금요일 / 토요일 오전 (주중 학습 미흡 학생에 한해 참석)",
    parentTextbooks:
      "시중 교재인 「어법끝 START (쎄듀)」, 「마더텅 고2 영어 미니 모의고사 (12문항)」, 「워드마스터 수능 2000 (이투스북)」 3권으로 진행합니다.\n교재는 모두 개별 구매하여 첫 등원하는 날(또는 구매 가능 시 바로) 지참해 주시면 됩니다.",
    studentTextbooks:
      "• 개별 구매(3권): 어법끝 START (쎄듀), 마더텅 고2 영어 미니 모의고사 (12문항), 워드마스터 수능 2000 (이투스북)",
  },
  심학3: {
    fullLabel: "심학고 예비고3",
    regularSchedule: "매주 화 20:00 ~ 22:00 / 토 15:00 ~ 17:00",
    clinicSchedule: "매주 화 18:00 ~ 20:00 / 토 13:00 ~ 15:00 (수업 전 진행)",
    extraClinic: "매주 금요일 / 토요일 오전 (주중 학습 미흡 학생에 한해 참석)",
    parentTextbooks:
      "시중 교재인 「어법끝 실전 모의고사 (쎄듀)」, 「EBS 수능 기출의 미래 영어독해 (EBS)」, 「워드마스터 수능 2000 (이투스북)」과 함께 강사 자체 제작 듣기 교재로 진행합니다.\n자체 듣기 교재는 학원에서 제본 배부할 예정이므로, 시중 교재 3권은 개별 구매하여 지참해 주시면 됩니다.",
    studentTextbooks:
      "• 개별 구매(3권): 어법끝 실전 모의고사 (쎄듀), EBS 수능 기출의 미래 영어독해, 워드마스터 수능 2000 (이투스북)\n• 학원 배부: 고3 실전 듣기 자체 제본 교재",
  },
};

export function buildNewStudentParentMessage(
  name: string,
  className: string,
  firstDay = ""
): string {
  const cls = getClassDef(className);
  const tpl = ONBOARDING_TEMPLATES[cls.id] || ONBOARDING_TEMPLATES["심학1"];
  const firstDayLine = firstDay.trim() ? `\n• 첫 등원일: ${firstDay.trim()}` : "";

  return `[입시는이쌤 영어 · 김웅기T] ${tpl.fullLabel} 수강 안내

안녕하십니까, ${name} 학생 학부모님.
입시는이쌤 고등부 ${cls.school} 영어를 담당하는 강사 김웅기입니다.
${name} 학생의 등록을 진심으로 환영하며, 수업 시간표·교재 및 첫 수업 안내를 드립니다.

1. 시간표 및 클리닉${firstDayLine}
• 정규 수업: ${tpl.regularSchedule}
• 정규 클리닉: ${tpl.clinicSchedule}
• 추가 의무 클리닉: ${tpl.extraClinic}

추가 의무 클리닉은 전체 학생이 아닌, 주중 단어 시험 미통과·과제 미흡·클리닉 성취도 부족 등 공백이 발생한 해당 학생에 한해 진행하는 보충 시간입니다. 보완 정도에 따라 귀가 시간이 달라질 수 있으며, 매주 수업 종료 후 출결·단어·클리닉 결과와 보완점을 담은 학부모 정밀 리포트를 발송해 드립니다.

2. 교재
${tpl.parentTextbooks}

3. 첫 수업 전 초기 상담(10~15분) 및 후속 안내
첫 수업 전(또는 첫 등원 시) ${name} 학생과 10~15분 정도 1:1 초기 상담을 진행할 예정입니다. 학생의 현재 학습 상황과 강점·약점을 미리 파악하여 앞으로의 수업 및 학습 방향을 잡기 위함이니 부담 갖지 않으셔도 됩니다.
학부모님은 별도로 참석하지 않으셔도 괜찮으며, 곧 전화드려 인사 및 상담 일정을 상의드리겠습니다. (첫 수업 완료 후에는 학생의 수업 태도와 학습 진단을 바탕으로 학부모님과 별도 상담을 진행할 예정입니다.)

4. 강사 OT 영상 안내
자세한 제 소개 및 성과, 수업 내용과 연간 커리큘럼은 아래 OT 영상에서도 확인하실 수 있습니다.
▶ ${cls.otYoutubeUrl}

궁금하신 점 있으시면 언제든 이 번호로 연락 주시기 바랍니다. 학원을 믿고 선택해 주신 만큼 실질적인 결과로 끝까지 책임을 다하겠습니다. 감사합니다.

입시는이쌤 영어 강사 김웅기 드림`;
}

export function buildNewStudentStudentMessage(
  name: string,
  className: string,
  firstDay = ""
): string {
  const cls = getClassDef(className);
  const tpl = ONBOARDING_TEMPLATES[cls.id] || ONBOARDING_TEMPLATES["심학1"];
  const firstDayNote = firstDay.trim() ? ` (${firstDay.trim()} 첫 수업)` : "";

  return `안녕하세요, ${name} 학생! 입시는이쌤 ${tpl.fullLabel} 영어 담당 김웅기 선생님입니다 😊
등록 반갑고, 앞으로 함께 영어 확실하게 잡아봐요!

■ 수업 시간${firstDayNote}
• 정규 수업: ${tpl.regularSchedule}
• 클리닉: ${tpl.clinicSchedule}

■ 준비물 & 교재
• 첫날은 필기구만 챙겨와도 괜찮습니다! (교재는 준비되는 대로 챙겨와 주세요)
${tpl.studentTextbooks}

■ 강사 OT 영상 (수업 전에 짧게 보고 오면 흐름 잡기 좋습니다!)
▶ ${cls.otYoutubeUrl}

첫 등원할 때 10분 정도 가볍게 1:1로 이야기 나누면서 현재 영어 학습 상황 함께 체크할 예정이에요. 부담 갖지 말고 편하게 오세요!
이 번호 '김웅기 영어선생님'으로 저장해 두시고, 궁금한 점이나 지각·결석 이슈가 생기면 언제든 편하게 연락 주세요 🙌`;
}

export type Step4MessageMode = "new" | "new_parent" | "new_student" | "existing";

export function buildStep4Message(
  name: string,
  className: string,
  mode: Step4MessageMode = "new_parent",
  firstDay = ""
): string {
  if (mode === "new" || mode === "new_parent") {
    return buildNewStudentParentMessage(name, className, firstDay);
  }
  if (mode === "new_student") {
    return buildNewStudentStudentMessage(name, className, firstDay);
  }

  const cls = getClassDef(className);
  const ot = cls.otYoutubeUrl;

  // Existing student opening notice
  const firstDayStr =
    cls.id === "심학1" ? "12월 17일(목) 18:00"
    : cls.id === "교하1" ? "12월 16일(수) 20:00"
    : cls.id === "심학2" ? "12월 16일(수) 18:00"
    : "12월 19일(토) 15:00";
  const bookDue =
    cls.id === "심학2" ? "12월 21일(월)"
    : cls.id === "교하1" ? "12월 23일(수)"
    : "12월 22일(화)";

  return `[입시는이쌤 영어 · 김웅기T] ${cls.school} 예비고${cls.grade} 담당 강사 인사 및 개강 안내

안녕하십니까, 학부모님.
12월 16일부터 ${cls.school} 예비고${cls.grade} 영어 수업을 담당하게 된 강사 김웅기입니다.

■ 수업 및 클리닉 시간표
• 정규 수업: ${cls.schedule}
• 정규 클리닉: ${cls.clinic}
• 첫 수업일: ${firstDayStr} (시중 교재는 ${bookDue} 수업 전까지 개별 구매 후 지참)

■ 강사 OT 영상 안내
자세한 제 소개 및 성과, 수업 내용과 연간 커리큘럼은 아래 OT 영상에서 확인하실 수 있습니다.
▶ ${ot}

금일 오후 10시 이후부터 이번 주 중으로 순차적으로 간단한 인사 및 겨울방학 학습 방향 안내차 전화드리겠습니다. 통화가 어려우신 시간대가 있으실 경우 미리 회신해 주시면 맞추어 연락드리겠습니다. 감사합니다.

입시는이쌤 영어 강사 김웅기 드림`;
}

export function buildSmsUrl(phone: string, body: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  const encoded = encodeURIComponent(body);
  const isApple =
    typeof navigator !== "undefined" &&
    /iPad|iPhone|iPod|Macintosh/i.test(navigator.userAgent);
  const sep = isApple ? "&" : "?";
  return `sms:${digits}${sep}body=${encoded}`;
}

export function getSmsByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    bytes += text.charCodeAt(i) > 127 ? 2 : 1;
  }
  return bytes;
}

export { WK_CLASSES };
