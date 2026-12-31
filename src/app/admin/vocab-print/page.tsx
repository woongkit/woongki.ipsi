"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Check,
  Printer,
  QrCode,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { getLocalTodayIso, normalizeClassName, WK_CLASSES } from "@/lib/classes";
import { formatKoreanShortDate, getScheduledVocabRange } from "@/lib/wk-ops";
import {
  buildWordMapFromQuestions,
  formatDayRangeLabel,
  generateVocabTierSets,
  getWordsForDays,
  TIER_META,
  WORDMASTER_ALL_DAYS,
  type GeneratedVocabQuestion,
  type VocabDirectionMode,
  type VocabTierKey,
} from "@/lib/wordmaster";

const CLASS_OPTIONS = ["전체", ...WK_CLASSES.map((c) => c.id)];

const QUICK_RANGES: Array<{ label: string; from: number; to: number }> = [
  { label: "Day 01–03", from: 1, to: 3 },
  { label: "Day 04–06", from: 4, to: 6 },
  { label: "Day 07–09", from: 7, to: 9 },
  { label: "Day 10–12", from: 10, to: 12 },
  { label: "Day 13–17 (5일)", from: 13, to: 17 },
  { label: "Day 18–22 (5일)", from: 18, to: 22 },
  { label: "Day 23–27 (5일)", from: 23, to: 27 },
  { label: "Day 01–12 (누적)", from: 1, to: 12 },
];

const ITEMS_PER_PAGE = 50;

function padNum(n: number) {
  return n >= 100 ? String(n) : String(n).padStart(2, "0");
}

function makeRange(from: number, to: number): number[] {
  const s = Math.min(from, to);
  const e = Math.max(from, to);
  const out: number[] = [];
  for (let d = s; d <= e; d++) out.push(d);
  return out;
}

interface SheetPageSpec {
  key: string;
  tier: VocabTierKey;
  isAnswer: boolean;
  pageIndexInDoc: number;
  totalPagesInDoc: number;
  startIndex: number;
  totalItems: number;
  items: GeneratedVocabQuestion[];
}

export default function AdminVocabPrintPage() {
  // Day selection (ClassCard style: dropdown range + individual toggle grid)
  const [fromDay, setFromDay] = useState(4);
  const [toDay, setToDay] = useState(6);
  const [selectedDays, setSelectedDays] = useState<number[]>([4, 5, 6]);

  // Tiers (본시험 / 재시험 / 재재시험)
  const [selectedTiers, setSelectedTiers] = useState<Record<VocabTierKey, boolean>>({
    main: true,
    re1: true,
    re2: false,
  });

  // Output type (문제지 / 정답표)
  const [includeQuestionSheet, setIncludeQuestionSheet] = useState(true);
  const [includeAnswerSheet, setIncludeAnswerSheet] = useState(true);

  // Question count & direction
  const [countMode, setCountMode] = useState<"50" | "100" | "all" | "custom">("100");
  const [customCount, setCustomCount] = useState(80);
  const [direction, setDirection] = useState<VocabDirectionMode>("en2ko");
  const [seedOffset, setSeedOffset] = useState(0);

  // Class, Date, QR
  const [className, setClassName] = useState("전체");
  const [testDate, setTestDate] = useState(() => getLocalTodayIso());
  const [showQrOnSheet, setShowQrOnSheet] = useState(true);

  // Registered QR session links per tier (optional 1-click registration)
  const [registeredSessionIds, setRegisteredSessionIds] = useState<
    Partial<Record<VocabTierKey, string>>
  >({});
  const [registeringQr, setRegisteringQr] = useState(false);
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [origin, setOrigin] = useState("https://woongki-ipsi.vercel.app");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.origin) {
      setOrigin(window.location.origin);
    }
    const sp = new URLSearchParams(window.location.search);
    const clsParam = sp.get("class");
    const fromParam = Number(sp.get("from"));
    const toParam = Number(sp.get("to"));
    const tierParam = sp.get("tier");

    if (clsParam) {
      const norm = normalizeClassName(clsParam, "");
      if (norm && CLASS_OPTIONS.includes(norm)) {
        setClassName(norm);
      }
    }
    if (!Number.isNaN(fromParam) && fromParam >= 1 && fromParam <= 50) {
      const endDay =
        !Number.isNaN(toParam) && toParam >= 1 && toParam <= 50 ? toParam : fromParam;
      const s = Math.min(fromParam, endDay);
      const e = Math.max(fromParam, endDay);
      setFromDay(s);
      setToDay(e);
      setSelectedDays(makeRange(s, e));
    }
    if (tierParam === "main" || tierParam === "re1" || tierParam === "re2") {
      setSelectedTiers({
        main: tierParam === "main",
        re1: tierParam === "re1",
        re2: tierParam === "re2",
      });
    }
  }, []);

  const poolWords = useMemo(() => getWordsForDays(selectedDays), [selectedDays]);
  const rangeLabel = useMemo(() => formatDayRangeLabel(selectedDays), [selectedDays]);

  const effectiveCount = useMemo(() => {
    if (poolWords.length === 0) return 0;
    if (countMode === "all") return poolWords.length;
    if (countMode === "50") return Math.min(50, poolWords.length);
    if (countMode === "100") return Math.min(100, poolWords.length);
    return Math.max(1, Math.min(poolWords.length, Number(customCount) || 50));
  }, [poolWords.length, countMode, customCount]);

  const tierSets = useMemo(
    () =>
      generateVocabTierSets({
        selectedDays,
        questionCount: effectiveCount || 1,
        direction,
        seedOffset,
      }),
    [selectedDays, effectiveCount, direction, seedOffset]
  );

  // Clear previously registered QR session IDs whenever word selection / shuffle changes
  useEffect(() => {
    setRegisteredSessionIds({});
  }, [selectedDays, effectiveCount, direction, seedOffset]);

  // Generate QR code data URLs (per tier if registered, plus fallback /vocab-check)
  useEffect(() => {
    let active = true;
    async function genQrs() {
      const tiers: VocabTierKey[] = ["main", "re1", "re2"];
      const next: Record<string, string> = {};
      for (const tier of tiers) {
        const sid = registeredSessionIds[tier];
        const url = sid ? `${origin}/vocab-check?session=${sid}` : `${origin}/vocab-check`;
        try {
          next[tier] = await QRCode.toDataURL(url, {
            width: 140,
            margin: 1,
            color: { dark: "#111113", light: "#FFFFFF" },
          });
        } catch {
          // ignore
        }
      }
      if (active) setQrDataUrls(next);
    }
    genQrs();
    return () => {
      active = false;
    };
  }, [origin, registeredSessionIds]);

  const activeTiers = useMemo(
    () => (["main", "re1", "re2"] as VocabTierKey[]).filter((t) => selectedTiers[t]),
    [selectedTiers]
  );

  // Build flat ordered list of A4 pages to preview & print
  const sheetPages = useMemo<SheetPageSpec[]>(() => {
    if (selectedDays.length === 0 || effectiveCount === 0) return [];
    const pages: SheetPageSpec[] = [];

    for (const tier of activeTiers) {
      const items = tierSets[tier];
      if (!items || items.length === 0) continue;

      const chunkCount = Math.ceil(items.length / ITEMS_PER_PAGE);

      if (includeQuestionSheet) {
        for (let p = 0; p < chunkCount; p++) {
          const start = p * ITEMS_PER_PAGE;
          pages.push({
            key: `${tier}-q-${p}`,
            tier,
            isAnswer: false,
            pageIndexInDoc: p,
            totalPagesInDoc: chunkCount,
            startIndex: start,
            totalItems: items.length,
            items: items.slice(start, start + ITEMS_PER_PAGE),
          });
        }
      }

      if (includeAnswerSheet) {
        for (let p = 0; p < chunkCount; p++) {
          const start = p * ITEMS_PER_PAGE;
          pages.push({
            key: `${tier}-a-${p}`,
            tier,
            isAnswer: true,
            pageIndexInDoc: p,
            totalPagesInDoc: chunkCount,
            startIndex: start,
            totalItems: items.length,
            items: items.slice(start, start + ITEMS_PER_PAGE),
          });
        }
      }
    }

    return pages;
  }, [
    selectedDays.length,
    effectiveCount,
    activeTiers,
    tierSets,
    includeQuestionSheet,
    includeAnswerSheet,
  ]);

  function applyRange(f: number, t: number) {
    setFromDay(f);
    setToDay(t);
    setSelectedDays(makeRange(f, t));
  }

  function toggleDay(day: number) {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  }

  function toggleTier(tier: VocabTierKey) {
    setSelectedTiers((prev) => ({ ...prev, [tier]: !prev[tier] }));
  }

  async function handleRegisterQrSessions() {
    if (activeTiers.length === 0 || effectiveCount === 0) {
      toast.error("먼저 Day 범위와 시험 구분을 선택해 주세요.");
      return;
    }
    setRegisteringQr(true);
    try {
      const nextIds: Partial<Record<VocabTierKey, string>> = { ...registeredSessionIds };
      const shortDate = formatKoreanShortDate(testDate) || testDate;
      const clsPrefix = className !== "전체" ? `[${className}] ` : "";

      for (const tier of activeTiers) {
        const items = tierSets[tier];
        if (!items.length) continue;
        const wordMap = buildWordMapFromQuestions(items);
        const title = `${clsPrefix}${shortDate} 워마 ${rangeLabel} ${TIER_META[tier].label} (${items.length}문항)`;

        const res = await fetch("/api/admin/vocab-check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            class_name: className,
            test_date: testDate,
            total_questions: items.length,
            pass_score: 90,
            word_map: wordMap,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "QR 세션 등록 실패");
        }
        if (json.session?.id) {
          nextIds[tier] = json.session.id;
        }
      }

      setRegisteredSessionIds(nextIds);
      setShowQrOnSheet(true);
      toast.success(
        `${activeTiers.map((t) => TIER_META[t].label).join("·")} QR 오답 세션 등록 완료! 시험지 QR에 자동 연결되었습니다.`
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "QR 세션 등록 중 오류가 발생했습니다.");
    } finally {
      setRegisteringQr(false);
    }
  }

  function handlePrint() {
    if (sheetPages.length === 0) {
      toast.error("출력할 시험지가 없습니다. Day·시험 구분·출력 종류를 선택해 주세요.");
      return;
    }
    window.print();
  }

  const allTiersRegistered =
    activeTiers.length > 0 && activeTiers.every((t) => Boolean(registeredSessionIds[t]));

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111113]">
      {/* Print-specific exact A4 sheet CSS */}
      <style jsx global>{`
        .vp-page {
          width: 210mm;
          height: 297mm;
          padding: 9mm 11mm 8mm;
          background: #ffffff;
          color: #111113;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          box-sizing: border-box;
          overflow: hidden;
          font-family: "Pretendard", -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .vp-preview-card {
          box-shadow: 0 8px 30px -14px rgba(17, 17, 19, 0.25);
          border: 1px solid #d4d4d8;
          margin: 0 auto 24px;
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          html,
          body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .vp-preview-wrap {
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
          }
          .vp-preview-card {
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
          }
          .vp-page {
            page-break-after: always;
            break-after: page;
          }
          .vp-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      {/* ================= CONTROL PANEL (Hidden on Print) ================= */}
      <div className="print:hidden max-w-6xl mx-auto px-5 py-7 space-y-5">
        {/* Top Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              href="/admin/vocab-check"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#111113] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              단어 오답 QR · 집계로 돌아가기
            </Link>
            <div className="flex items-center gap-2.5">
              <Printer className="w-6 h-6 text-[#111113]" />
              <h1 className="text-[22px] font-black tracking-tight">
                단어 시험지 출력기 (워드마스터 수능 2000)
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Day 범위를 선택하고 <strong>본시험 · 재시험 · 재재시험</strong>과{" "}
              <strong>문제지 · 정답표</strong>를 체크해 바로 A4 인쇄 또는 PDF로 저장하세요.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSeedOffset((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-slate-300 hover:border-[#111113] text-xs font-bold rounded-xl cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              문항 다시 섞기
            </button>
            <button
              type="button"
              disabled={registeringQr || activeTiers.length === 0 || effectiveCount === 0}
              onClick={handleRegisterQrSessions}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                allTiersRegistered
                  ? "bg-[#EDF5F1] text-[#166534] border-[#86EFAC]"
                  : "bg-white text-[#111113] border-[#111113] hover:bg-slate-100"
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              {registeringQr
                ? "QR 세션 등록 중..."
                : allTiersRegistered
                ? "QR 오답 세션 연동됨 ✓"
                : "단어 오답 QR 세션 자동 등록"}
            </button>
            <button
              type="button"
              disabled={sheetPages.length === 0}
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#111113] hover:bg-[#27272A] disabled:opacity-40 text-white text-xs font-black rounded-xl cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              인쇄 / PDF 저장 ({sheetPages.length}쪽)
            </button>
          </div>
        </div>

        {/* Settings Bento Grid */}
        <div className="grid lg:grid-cols-[1.35fr_1fr] gap-4">
          {/* LEFT: Day Range Picker (ClassCard style) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-[#111113] text-white text-[10.5px] font-black">
                  STEP 1
                </span>
                <h2 className="text-sm font-black">Day 범위 선택 (Day 01–50 · 총 2,000단어)</h2>
              </div>
              <span className="text-xs font-black text-[#111113] tabular-nums">
                {rangeLabel}{" "}
                <span className="text-slate-500 font-semibold">
                  ({selectedDays.length}개 Day · {poolWords.length}단어)
                </span>
              </span>
            </div>

            {/* Per-Class Scheduled Range Quick Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 bg-indigo-50/70 border border-indigo-200 rounded-xl px-3 py-2 text-xs">
              <span className="font-black text-indigo-900 mr-1">
                {formatKoreanShortDate(testDate) || testDate} 반별 단어시험 범위:
              </span>
              {WK_CLASSES.map((c) => {
                const sched = getScheduledVocabRange(c.id, testDate);
                if (!sched) return null;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setClassName(c.id);
                      setFromDay(sched.fromDay);
                      setToDay(sched.toDay);
                      setSelectedDays(makeRange(sched.fromDay, sched.toDay));
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11.5px] font-bold transition-colors cursor-pointer ${
                      className === c.id &&
                      fromDay === sched.fromDay &&
                      toDay === sched.toDay
                        ? "bg-indigo-700 text-white border-indigo-700"
                        : "bg-white text-indigo-950 border-indigo-200 hover:border-indigo-600"
                    }`}
                  >
                    {c.id} · {sched.label.replace(/^워마\s*/, "")}
                  </button>
                );
              })}
            </div>

            {/* Start ~ End Dropdowns + Quick Presets */}
            <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
              <span className="font-bold text-slate-600">범위 지정:</span>
              <select
                value={fromDay}
                onChange={(e) => {
                  const nextFrom = Number(e.target.value);
                  setFromDay(nextFrom);
                  applyRange(nextFrom, Math.max(nextFrom, toDay));
                }}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
              >
                {WORDMASTER_ALL_DAYS.map((d) => (
                  <option key={d} value={d}>
                    Day {String(d).padStart(2, "0")}
                  </option>
                ))}
              </select>
              <span className="font-bold text-slate-400">~</span>
              <select
                value={toDay}
                onChange={(e) => {
                  const nextTo = Number(e.target.value);
                  setToDay(nextTo);
                  applyRange(Math.min(fromDay, nextTo), nextTo);
                }}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
              >
                {WORDMASTER_ALL_DAYS.map((d) => (
                  <option key={d} value={d}>
                    Day {String(d).padStart(2, "0")}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                {QUICK_RANGES.map((r) => (
                  <button
                    key={r.label}
                    type="button"
                    onClick={() => applyRange(r.from, r.to)}
                    className="px-2 py-1 bg-white hover:bg-[#111113] hover:text-white border border-slate-200 rounded-md text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    {r.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedDays([])}
                  className="px-2 py-1 bg-white hover:bg-rose-50 hover:text-rose-600 border border-slate-200 rounded-md text-[11px] font-bold text-slate-500 cursor-pointer"
                >
                  해제
                </button>
              </div>
            </div>

            {/* 10x5 Interactive Day Toggle Grid */}
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 tabular-nums">
              {WORDMASTER_ALL_DAYS.map((d) => {
                const picked = selectedDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`py-1.5 text-[11.5px] font-bold rounded-lg border transition-all cursor-pointer ${
                      picked
                        ? "bg-[#111113] text-white border-[#111113]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-[#111113]"
                    }`}
                  >
                    D{String(d).padStart(2, "0")}
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Tier + Output + Count Options */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#111113]" />
              <h2 className="text-sm font-black">STEP 2. 시험 구분 · 출력 옵션</h2>
            </div>

            {/* Tier checkboxes: 본시험 / 재시험 / 재재시험 */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-600">
                시험 구분 (복수 선택 가능 · 각 시험마다 다른 순서/신규 단어 셔플)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(["main", "re1", "re2"] as VocabTierKey[]).map((tier) => {
                  const checked = selectedTiers[tier];
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => toggleTier(tier)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        checked
                          ? "bg-[#111113] text-white border-[#111113]"
                          : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black">{TIER_META[tier].label}</span>
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border ${
                            checked
                              ? "bg-white text-[#111113] border-white"
                              : "border-slate-300 bg-slate-50"
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                        </span>
                      </div>
                      <p
                        className={`text-[10px] mt-1 ${
                          checked ? "text-white/75" : "text-slate-400"
                        }`}
                      >
                        {tier === "main"
                          ? "기본 출제"
                          : tier === "re1"
                          ? "미출제 우선"
                          : "신규 셔플"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Output Type checkboxes: 문제지 / 정답표 */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-600">출력 종류 (복수 선택 가능)</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIncludeQuestionSheet((v) => !v)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-black flex items-center justify-between cursor-pointer transition-colors ${
                    includeQuestionSheet
                      ? "bg-[#111113] text-white border-[#111113]"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                  }`}
                >
                  <span>문제지 (학생용)</span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      includeQuestionSheet
                        ? "bg-white text-[#111113] border-white"
                        : "border-slate-300 bg-slate-50"
                    }`}
                  >
                    {includeQuestionSheet && <Check className="w-3 h-3" strokeWidth={3} />}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeAnswerSheet((v) => !v)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-black flex items-center justify-between cursor-pointer transition-colors ${
                    includeAnswerSheet
                      ? "bg-[#111113] text-white border-[#111113]"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                  }`}
                >
                  <span>정답표 (채점용)</span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      includeAnswerSheet
                        ? "bg-white text-[#111113] border-white"
                        : "border-slate-300 bg-slate-50"
                    }`}
                  >
                    {includeAnswerSheet && <Check className="w-3 h-3" strokeWidth={3} />}
                  </span>
                </button>
              </div>
            </div>

            {/* Question Count + Direction */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5">
                <p className="font-bold text-slate-600">문항 수</p>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ["50", "50문항"],
                      ["100", "100문항"],
                      ["all", "전체"],
                      ["custom", "직접"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setCountMode(k)}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        countMode === k
                          ? "bg-[#111113] text-white border-[#111113]"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {countMode === "custom" && (
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, poolWords.length)}
                    value={customCount}
                    onChange={(e) => setCustomCount(Number(e.target.value))}
                    className="w-24 px-2.5 py-1 border border-slate-300 rounded-lg font-bold text-xs"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <p className="font-bold text-slate-600">출제 유형</p>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ["en2ko", "영→한"],
                      ["ko2en", "한→영"],
                      ["mixed", "혼합"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setDirection(k)}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        direction === k
                          ? "bg-[#111113] text-white border-[#111113]"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Class + Date + QR Checkbox */}
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <select
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-xs"
                >
                  {CLASS_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      반: {c}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={testDate}
                  onChange={(e) => setTestDate(e.target.value)}
                  className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg font-bold text-xs"
                />
              </div>

              <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showQrOnSheet}
                  onChange={(e) => setShowQrOnSheet(e.target.checked)}
                  className="accent-[#111113] w-3.5 h-3.5"
                />
                <span>시험지에 오답 QR 인쇄</span>
              </label>
            </div>
          </div>
        </div>

        {/* Print Summary Bar */}
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div>
            출력 미리보기:{" "}
            <strong className="text-[#111113]">
              {activeTiers.length > 0
                ? activeTiers.map((t) => TIER_META[t].label).join(" · ")
                : "시험 구분 미선택"}
            </strong>{" "}
            ×{" "}
            <strong className="text-[#111113]">
              {[includeQuestionSheet && "문제지", includeAnswerSheet && "정답표"]
                .filter(Boolean)
                .join(" + ") || "출력 종류 미선택"}
            </strong>{" "}
            · 각 {effectiveCount}문항 · 총{" "}
            <strong className="text-[#111113]">{sheetPages.length}쪽 (A4)</strong>
          </div>
          <span className="text-[11px] text-slate-400">
            인쇄 창에서 &apos;배경 그래픽&apos;을 켜고 여백을 &apos;없음&apos;으로 설정하면 가장 깔끔하게 출력됩니다.
          </span>
        </div>
      </div>

      {/* ================= PRINTABLE A4 PAGES ================= */}
      <div className="vp-preview-wrap pb-16 px-4 overflow-x-auto">
        {sheetPages.length === 0 ? (
          <div className="print:hidden max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl py-16 text-center text-sm font-bold text-slate-400">
            위에서 Day 범위, 시험 구분(본/재/재재), 출력 종류(문제지/정답표)를 선택하면 A4 시험지 미리보기가 바로 표시됩니다.
          </div>
        ) : (
          sheetPages.map((pg) => {
            const meta = TIER_META[pg.tier];
            const half = Math.ceil(pg.items.length / 2);
            const leftItems = pg.items.slice(0, half);
            const rightItems = pg.items.slice(half);
            const sideLabel =
              pg.totalPagesInDoc > 1
                ? `${pg.pageIndexInDoc === 0 ? "앞면" : `${pg.pageIndexInDoc + 1}쪽`} · ${padNum(
                    pg.startIndex + 1
                  )}–${padNum(pg.startIndex + pg.items.length)}번`
                : `${padNum(pg.startIndex + 1)}–${padNum(pg.startIndex + pg.items.length)}번`;
            const qrImg = qrDataUrls[pg.tier];
            const showInfoHeader = !pg.isAnswer && pg.pageIndexInDoc === 0;

            return (
              <section key={pg.key} className="vp-page vp-preview-card">
                <div>
                  {/* Swiss Obsidian Masthead */}
                  <header className="flex items-stretch justify-between border-b-2 border-[#111113] pb-2 mb-2.5">
                    <div className="flex items-center gap-3 bg-[#111113] text-white px-3.5 py-2">
                      <span className="text-[11px] font-black tracking-wider bg-white text-[#111113] px-1.5 py-0.5">
                        {meta.code}
                      </span>
                      <div>
                        <div className="text-[12.5px] font-black tracking-tight leading-tight">
                          WORD MASTER 2000 · {rangeLabel}
                        </div>
                        <div className="text-[9.5px] font-semibold text-white/75 mt-0.5">
                          {className !== "전체" ? `[${className}] ` : ""}
                          {meta.label} · {sideLabel} ({pg.totalItems}문항)
                        </div>
                      </div>
                    </div>

                    <div className="text-right flex flex-col justify-center pl-3">
                      <div className="text-[12px] font-black tracking-wider text-[#111113]">
                        {pg.isAnswer ? "ANSWER KEY · 정답표" : "VOCAB TEST · 문제지"}
                      </div>
                      <div className="text-[9.5px] font-bold text-[#71717A] mt-0.5">
                        입시는이쌤 김웅기 영어 · {formatKoreanShortDate(testDate) || testDate}
                      </div>
                    </div>
                  </header>

                  {/* Info Bar (Front page of Question Sheet) OR Answer Banner */}
                  {pg.isAnswer ? (
                    <div className="flex items-center justify-between bg-[#F4F4F5] border-l-[3px] border-[#111113] px-3 py-1.5 mb-2.5 text-[9.5px] font-bold text-[#27272A]">
                      <span>
                        채점용 정답표 · {meta.label} ({rangeLabel} · {sideLabel})
                      </span>
                      <span>대표 의미 1개 이상 정확히 기재 시 정답 (90점 이상 통과)</span>
                    </div>
                  ) : showInfoHeader ? (
                    <div className="flex items-stretch gap-2.5 mb-2.5">
                      <div className="flex-1 border border-[#111113] px-3 py-2 flex flex-col justify-between gap-2 text-[10px] font-bold">
                        <div className="grid grid-cols-3 gap-3">
                          <div className="flex items-end gap-1.5">
                            <span className="text-[#52525B] shrink-0">반</span>
                            <span className="flex-1 border-b border-[#111113] pb-0.5 text-center font-black">
                              {className !== "전체" ? className : ""}
                            </span>
                          </div>
                          <div className="flex items-end gap-1.5">
                            <span className="text-[#52525B] shrink-0">이름</span>
                            <span className="flex-1 border-b border-[#111113] pb-0.5" />
                          </div>
                          <div className="flex items-end gap-1.5">
                            <span className="text-[#52525B] shrink-0">날짜</span>
                            <span className="flex-1 border-b border-[#111113] pb-0.5 text-center text-[9.5px]">
                              {formatKoreanShortDate(testDate)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-end gap-1.5 w-32">
                            <span className="text-[#52525B] shrink-0">점수</span>
                            <span className="flex-1 border-b border-[#111113]" />
                            <span className="text-[#71717A] tabular-nums">/ {pg.totalItems}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[9.5px] font-black">
                            <span>□ PASS</span>
                            <span>□ RETEST</span>
                          </div>
                          <span className="text-[9px] text-[#52525B] font-semibold">
                            {showQrOnSheet
                              ? "채점 후 우측 QR 스캔 → 틀린 번호 입력"
                              : meta.notice}
                          </span>
                        </div>
                      </div>

                      {showQrOnSheet && qrImg && (
                        <div className="border border-[#111113] px-2 py-1 flex flex-col items-center justify-center shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={qrImg} alt="단어 오답 QR" className="w-12 h-12" />
                          <span className="text-[7.5px] font-black text-[#111113] mt-0.5">
                            오답 입력 QR
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between bg-[#FAFAFB] border-y border-[#E4E4E7] px-3 py-1 mb-2.5 text-[9px] font-bold text-[#52525B]">
                      <span>
                        {meta.label} 이어서 ({sideLabel})
                      </span>
                      <span>{meta.notice}</span>
                    </div>
                  )}

                  {/* 2-Column 25 + 25 Word Table */}
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { list: leftItems, offset: pg.startIndex },
                      { list: rightItems, offset: pg.startIndex + half },
                    ].map((col, colIdx) => (
                      <div key={colIdx} className="border-t border-[#111113]">
                        {col.list.map((it, idx) => {
                          const qNo = col.offset + idx + 1;
                          const prompt = it.askMode === "ko2en" ? it.meaning : it.word;
                          const answer = it.askMode === "ko2en" ? it.word : it.meaning;

                          return (
                            <div
                              key={`${pg.key}-${qNo}`}
                              className="flex items-center border-b border-[#E4E4E7] h-[8.7mm] px-1 text-[10px]"
                            >
                              <span className="w-6 text-[9.5px] font-black text-[#71717A] tabular-nums shrink-0">
                                {padNum(qNo)}
                              </span>
                              <span
                                className={`w-[43%] pr-2 truncate ${
                                  it.askMode === "ko2en"
                                    ? "text-[9px] font-semibold text-[#111113]"
                                    : "text-[10.5px] font-extrabold text-[#111113]"
                                }`}
                              >
                                {prompt}
                              </span>
                              {pg.isAnswer ? (
                                <span className="flex-1 flex items-center justify-between gap-1 min-w-0">
                                  <span
                                    className={`truncate ${
                                      it.askMode === "ko2en"
                                        ? "text-[10.5px] font-black text-[#166534]"
                                        : "text-[9.2px] font-semibold text-[#27272A]"
                                    }`}
                                  >
                                    {answer}
                                  </span>
                                  <span className="text-[7.5px] font-bold text-[#71717A] bg-[#F4F4F5] px-1 shrink-0 tabular-nums">
                                    D{it.day}
                                  </span>
                                </span>
                              ) : (
                                <span className="flex-1 border-b border-dotted border-[#A1A1AA] h-4" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Page Footer */}
                <footer className="border-t border-[#E4E4E7] pt-1.5 flex items-center justify-between text-[8.5px] font-semibold text-[#71717A] tabular-nums">
                  <span>
                    WOONGKEY ENGLISH · 김웅기 영어 ({rangeLabel} · {meta.label} ·{" "}
                    {pg.isAnswer ? "정답표" : "문제지"})
                  </span>
                  <span>
                    Page {pg.pageIndexInDoc + 1} / {pg.totalPagesInDoc}
                  </span>
                </footer>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
