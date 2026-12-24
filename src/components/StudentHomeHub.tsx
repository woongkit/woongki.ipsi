"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Headphones,
  PartyPopper,
  PlayCircle,
  QrCode,
  Sparkles,
} from "lucide-react";
import type {
  HomeworkPdfLink,
  HomeworkTextbookItem,
  NextClassInfo,
  OmrMatchStatus,
  TextbookCategory,
} from "@/lib/student-homework";

export interface StudentPersonalAlert {
  id: string;
  tone: "rose" | "amber" | "indigo" | "sky";
  badge: string;
  title: string;
  detail: string;
  href: string;
  ctaLabel: string;
}

export interface StudentHomeworkCardData {
  item: HomeworkTextbookItem;
  omrStatus: OmrMatchStatus;
}

export interface StudentHomeHubProps {
  studentId: string;
  studentName: string;
  className: string;
  classLabel: string;
  nextClass: NextClassInfo;
  dueLabel: string;
  noticeId: string | null;
  noticeTitle: string | null;
  personalAlerts: StudentPersonalAlert[];
  homeworkCards: StudentHomeworkCardData[];
  pdfLinks: HomeworkPdfLink[];
  latestVideo: {
    id: string;
    title: string;
    videoUrl: string;
    createdAt: string;
  } | null;
}

const CATEGORY_STYLES: Record<
  TextbookCategory,
  {
    pillBg: string;
    pillText: string;
    iconBg: string;
    iconText: string;
    borderAccent: string;
  }
> = {
  antifreeze: {
    pillBg: "bg-indigo-100",
    pillText: "text-indigo-800",
    iconBg: "bg-indigo-600",
    iconText: "text-white",
    borderAccent: "border-indigo-200",
  },
  madotung: {
    pillBg: "bg-sky-100",
    pillText: "text-sky-800",
    iconBg: "bg-sky-600",
    iconText: "text-white",
    borderAccent: "border-sky-200",
  },
  grammar: {
    pillBg: "bg-emerald-100",
    pillText: "text-emerald-800",
    iconBg: "bg-emerald-600",
    iconText: "text-white",
    borderAccent: "border-emerald-200",
  },
  vocab: {
    pillBg: "bg-amber-100",
    pillText: "text-amber-800",
    iconBg: "bg-amber-500",
    iconText: "text-white",
    borderAccent: "border-amber-200",
  },
  listening: {
    pillBg: "bg-violet-100",
    pillText: "text-violet-800",
    iconBg: "bg-violet-600",
    iconText: "text-white",
    borderAccent: "border-violet-200",
  },
  clinic: {
    pillBg: "bg-zinc-200",
    pillText: "text-zinc-800",
    iconBg: "bg-zinc-800",
    iconText: "text-white",
    borderAccent: "border-zinc-200",
  },
  other: {
    pillBg: "bg-zinc-100",
    pillText: "text-zinc-700",
    iconBg: "bg-zinc-700",
    iconText: "text-white",
    borderAccent: "border-zinc-200",
  },
};

function CategoryIcon({ category }: { category: TextbookCategory }) {
  switch (category) {
    case "antifreeze":
    case "madotung":
      return <ClipboardCheck className="w-4 h-4" />;
    case "vocab":
      return <BookMarked className="w-4 h-4" />;
    case "listening":
      return <Headphones className="w-4 h-4" />;
    case "clinic":
      return <FileText className="w-4 h-4" />;
    default:
      return <BookOpen className="w-4 h-4" />;
  }
}

export function StudentHomeHub({
  studentId,
  studentName,
  className,
  classLabel,
  nextClass,
  dueLabel,
  noticeId,
  noticeTitle,
  personalAlerts,
  homeworkCards,
  pdfLinks,
  latestVideo,
}: StudentHomeHubProps) {
  const storageKey = `wk_hw_checks_v1_${studentId}_${noticeId || "none"}`;
  const [selfChecked, setSelfChecked] = useState<Record<string, boolean>>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          setSelfChecked(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, [storageKey]);

  const toggleSelfCheck = (itemId: string) => {
    setSelfChecked((prev) => {
      const next = { ...prev, [itemId]: !prev[itemId] };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Compute live progress across textbook homework cards
  const totalTasks = homeworkCards.length;
  const completedTasks = homeworkCards.filter((card) => {
    if (card.item.omrRequired) {
      return card.omrStatus.submitted;
    }
    return Boolean(hydrated && selfChecked[card.item.id]);
  }).length;

  const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const allHomeworkDone = totalTasks > 0 && completedTasks === totalTasks;
  const unsubmittedOmrCount = homeworkCards.filter(
    (c) => c.item.omrRequired && !c.omrStatus.submitted
  ).length;

  const displayDue = dueLabel
    ? dueLabel.replace(/수업\s*시작\s*전까지/, "").trim()
    : nextClass.shortLabel;

  return (
    <section className="bg-[#F8F9FB] min-h-[calc(100vh-140px)] py-6 sm:py-10">
      <div className="jp-container max-w-3xl space-y-6">
        {/* 1. Student Greeting & Next-Class Countdown Card */}
        <div className="bg-white rounded-3xl border border-[#E4E4E7] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#111113] text-white text-[11.5px] font-bold">
                  {className}
                </span>
                <span className="text-[12px] font-semibold text-[#71717A]">{classLabel}</span>
              </div>
              <h1 className="text-[23px] sm:text-[28px] font-black tracking-[-0.03em] text-[#111113] leading-snug">
                안녕, {studentName}님 👋
              </h1>
              <p className="text-[13.5px] text-[#52525B] flex items-center gap-1.5 flex-wrap">
                <CalendarClock className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  다음 수업 <strong className="text-[#111113] wk-nums">{nextClass.shortLabel}</strong>
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11.5px] font-black wk-nums">
                  {nextClass.dDayBadge}
                </span>
              </p>
            </div>

            <Link
              href="/student"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#111113] text-[13px] font-bold transition-colors shrink-0 w-fit"
            >
              <span>내 성적 · 오답장</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Live Homework Progress Bar */}
          {totalTasks > 0 && (
            <div
              className={`rounded-2xl p-4 border transition-colors ${
                allHomeworkDone
                  ? "bg-emerald-50/80 border-emerald-200"
                  : "bg-[#FAFAFB] border-[#EFEFF2]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#111113]">
                  {allHomeworkDone ? (
                    <>
                      <PartyPopper className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-800">
                        다음 수업 과제 준비 끝! 정말 잘했어요
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <span>
                        다음 수업까지 할 일{" "}
                        <span className="text-indigo-600 wk-nums">
                          {completedTasks} / {totalTasks}
                        </span>{" "}
                        완료
                      </span>
                    </>
                  )}
                </div>
                <span className="text-[12.5px] font-black text-[#52525B] wk-nums">
                  {progressPct}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#E4E4E7] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    allHomeworkDone ? "bg-emerald-500" : "bg-indigo-600"
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {unsubmittedOmrCount > 0 && (
                <p className="mt-2 text-[12px] font-bold text-rose-600">
                  ※ 아직 제출하지 않은 OMR 과제가 {unsubmittedOmrCount}건 있어요. 수업 전에 꼭 제출해 주세요!
                </p>
              )}
            </div>
          )}
        </div>

        {/* 2. Personal Alerts (Only visible when student actually has retest / clinic / absent makeup) */}
        {personalAlerts.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-black text-[#111113]">
                  🔥 꼭 챙겨야 할 개인 보완
                </span>
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-black wk-nums">
                  {personalAlerts.length}건
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              {personalAlerts.map((alert) => {
                const cardCls =
                  alert.tone === "rose"
                    ? "bg-rose-50 border-rose-200 hover:border-rose-400"
                    : alert.tone === "amber"
                      ? "bg-amber-50 border-amber-200 hover:border-amber-400"
                      : alert.tone === "indigo"
                        ? "bg-indigo-50 border-indigo-200 hover:border-indigo-400"
                        : "bg-sky-50 border-sky-200 hover:border-sky-400";
                const badgeCls =
                  alert.tone === "rose"
                    ? "bg-rose-600 text-white"
                    : alert.tone === "amber"
                      ? "bg-amber-600 text-white"
                      : alert.tone === "indigo"
                        ? "bg-indigo-600 text-white"
                        : "bg-sky-600 text-white";

                return (
                  <Link
                    key={alert.id}
                    href={alert.href}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border transition-all group ${cardCls}`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black ${badgeCls}`}
                        >
                          <AlertCircle className="w-3 h-3" />
                          {alert.badge}
                        </span>
                        <span className="text-[14.5px] font-black text-[#111113]">
                          {alert.title}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-[#52525B] leading-relaxed">
                        {alert.detail}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white border border-[#D4D4D8] group-hover:border-[#111113] text-[12.5px] font-black text-[#111113] shrink-0 w-fit">
                      {alert.ctaLabel}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. Textbook-by-Textbook Homework Cards */}
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-2 px-1">
            <div>
              <h2 className="text-[17px] sm:text-[18px] font-black text-[#111113]">
                📚 다음 수업까지 교재별 할 일
              </h2>
              {displayDue && (
                <p className="text-[12.5px] text-[#71717A] mt-0.5">
                  제출 기한: <strong className="text-[#3F3F46]">{displayDue}</strong> 전까지
                </p>
              )}
            </div>
            {noticeId && (
              <Link
                href={`/notice/${noticeId}`}
                className="text-[12px] font-bold text-[#71717A] hover:text-[#111113] shrink-0"
              >
                공지 원문 →
              </Link>
            )}
          </div>

          {homeworkCards.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E4E4E7] p-6 text-center space-y-2">
              <p className="text-[14px] font-bold text-[#111113]">
                아직 등록된 이번 주 과제 공지가 없어요.
              </p>
              <p className="text-[12.5px] text-[#71717A]">
                수업 직후 선생님이 올리는 과제 안내가 이곳에 교재별로 정리됩니다.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {homeworkCards.map(({ item, omrStatus }) => {
                const style = CATEGORY_STYLES[item.category];
                const isDone = item.omrRequired
                  ? omrStatus.submitted
                  : Boolean(hydrated && selfChecked[item.id]);

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border transition-all p-5 space-y-3.5 ${
                      isDone
                        ? "bg-emerald-50/40 border-emerald-200"
                        : item.omrRequired
                          ? "bg-white border-rose-200 shadow-[0_2px_12px_rgba(225,29,72,0.05)]"
                          : "bg-white border-[#E4E4E7]"
                    }`}
                  >
                    {/* Card Header: Textbook Badge + Live OMR Status or Self-Check */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 mt-0.5 ${
                            isDone ? "bg-emerald-600 text-white" : `${style.iconBg} ${style.iconText}`
                          }`}
                        >
                          {isDone ? (
                            <Check className="w-5 h-5" strokeWidth={2.5} />
                          ) : (
                            <CategoryIcon category={item.category} />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${style.pillBg} ${style.pillText}`}
                            >
                              {item.categoryLabel}
                            </span>
                            {item.omrScope && (
                              <span className="px-2 py-0.5 rounded-md bg-[#F4F4F5] text-[#3F3F46] text-[11px] font-extrabold wk-nums">
                                {item.omrScope}
                              </span>
                            )}
                          </div>
                          <h3
                            className={`text-[16px] sm:text-[17px] font-black mt-1 leading-snug ${
                              isDone ? "text-emerald-950" : "text-[#111113]"
                            }`}
                          >
                            {item.bookTitle}
                          </h3>
                          {item.subtitle && (
                            <p className="text-[12px] text-[#71717A] mt-0.5">{item.subtitle}</p>
                          )}
                        </div>
                      </div>

                      {/* Right Status Pill: Live OMR or Interactive Self-Check */}
                      {item.omrRequired ? (
                        omrStatus.submitted ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[12px] font-black shrink-0 wk-nums">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            제출 완료
                            {typeof omrStatus.score === "number" &&
                            typeof omrStatus.maxScore === "number" &&
                            omrStatus.maxScore > 0
                              ? ` (${omrStatus.score}/${omrStatus.maxScore})`
                              : ""}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[12px] font-black shrink-0">
                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                            OMR 미제출
                          </span>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleSelfCheck(item.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-black border transition-all shrink-0 cursor-pointer ${
                            isDone
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-[#FAFAFB] hover:bg-[#F4F4F5] text-[#52525B] border-[#D4D4D8]"
                          }`}
                        >
                          {isDone ? (
                            <>
                              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                              <span>완료!</span>
                            </>
                          ) : (
                            <>
                              <span className="w-3.5 h-3.5 rounded border-2 border-[#A1A1AA] inline-block" />
                              <span>완료 체크</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {/* Task Bullets */}
                    {item.tasks.length > 0 && (
                      <ul className="space-y-1.5 pl-1">
                        {item.tasks.map((task, idx) => (
                          <li
                            key={idx}
                            className={`flex items-start gap-2 text-[13.5px] leading-relaxed ${
                              isDone ? "text-[#52525B]" : "text-[#27272A]"
                            }`}
                          >
                            <span className="text-[#A1A1AA] font-bold mt-0.5 select-none">•</span>
                            <span>{task}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Action Row inside Card */}
                    {item.omrRequired && item.omrHref && (
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        {omrStatus.submitted ? (
                          <>
                            {typeof omrStatus.wrongCount === "number" &&
                            omrStatus.wrongCount > 0 ? (
                              <Link
                                href={`/wrong-notes/${studentId}`}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-900 text-[13px] font-black transition-colors"
                              >
                                <span>틀린 {omrStatus.wrongCount}문항 오답 복습</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </Link>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[12.5px] font-bold text-emerald-700">
                                <Sparkles className="w-3.5 h-3.5" />
                                만점 제출 완료! 아주 잘했어요
                              </span>
                            )}
                            <Link
                              href={item.omrHref}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-[12px] font-bold text-[#71717A] hover:text-[#111113] transition-colors"
                            >
                              다시 제출하기
                            </Link>
                          </>
                        ) : (
                          <Link
                            href={item.omrHref}
                            className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#111113] hover:bg-[#27272A] text-white text-[13.5px] font-black transition-colors"
                          >
                            <ClipboardCheck className="w-4 h-4" />
                            <span>지금 OMR 제출하기</span>
                            <ArrowUpRight className="w-4 h-4" />
                          </Link>
                        )}
                      </div>
                    )}

                    {/* Vocab Helper Shortcuts right inside WordMaster Card */}
                    {item.category === "vocab" && (
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        <Link
                          href={`/vocab-wrongs/${studentId}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[12.5px] font-bold transition-colors"
                        >
                          <BookMarked className="w-3.5 h-3.5" />
                          <span>내 단어 오답장 복습</span>
                        </Link>
                        <Link
                          href="/vocab-check"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAFAFB] hover:bg-[#F4F4F5] border border-[#E4E4E7] text-[#3F3F46] text-[12.5px] font-bold transition-colors"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>단어 오답 QR 입력</span>
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. This Lesson's Review Video & Answer Key PDFs (1-Tap Strip) */}
        {(latestVideo || pdfLinks.length > 0) && (
          <div className="bg-white rounded-3xl border border-[#E4E4E7] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15.5px] font-black text-[#111113]">
                🎬 이번 수업 복습 영상 · 해설지
              </h2>
              <Link
                href="/lecture"
                className="text-[12px] font-bold text-[#71717A] hover:text-[#111113]"
              >
                전체 보기 →
              </Link>
            </div>

            {latestVideo && (
              <a
                href={latestVideo.videoUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#111113] hover:bg-[#27272A] text-white transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-rose-600 text-white inline-flex items-center justify-center shrink-0">
                    <PlayCircle className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-white/65">
                      최신 복습 영상 · 결석/복습용
                    </span>
                    <span className="block text-[14px] font-black truncate mt-0.5">
                      {latestVideo.title}
                    </span>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-white/70 group-hover:text-white shrink-0" />
              </a>
            )}

            {pdfLinks.length > 0 && (
              <div className="space-y-2">
                <p className="text-[12px] font-bold text-[#71717A]">
                  정답 · 해설지 PDF 바로 받기
                </p>
                <div className="flex flex-wrap gap-2">
                  {pdfLinks.map((pdf, i) => (
                    <a
                      key={i}
                      href={pdf.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#111113] text-[12.5px] font-bold transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>{pdf.label}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {noticeTitle && (
              <div className="pt-2 border-t border-[#F1F1F4] flex items-center justify-between text-[12px] text-[#71717A]">
                <span className="truncate">기준 공지: {noticeTitle}</span>
                <Link
                  href="/resources"
                  className="font-bold text-[#52525B] hover:text-[#111113] shrink-0 ml-2"
                >
                  자료실 전체 →
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
