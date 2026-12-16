"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  BookOpenCheck,
  ArrowLeft,
  Search,
  Eye,
  EyeOff,
  Layers,
  Flame,
  Sparkles,
} from "lucide-react";

export interface VocabTestItem {
  id: string;
  title: string;
  date: string | null;
  words: {
    id: string;
    word: string;
    meaning: string;
    wrongId: string;
    createdAt: string;
  }[];
}

export interface CumulativeWordItem {
  word: string;
  meaning: string;
  count: number;
  tests: { id: string; title: string; date: string | null }[];
}

interface VocabWrongsViewerProps {
  student: {
    id: string;
    name: string;
    nickname?: string | null;
    class_name?: string | null;
  };
  tests: VocabTestItem[];
  allWords: CumulativeWordItem[];
}

export function VocabWrongsViewer({ student, tests, allWords }: VocabWrongsViewerProps) {
  const [selectedTab, setSelectedTab] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealedWords, setRevealedWords] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<"count" | "alpha">("count");

  const displayName = student.nickname || student.name;

  const toggleReveal = (word: string) => {
    setRevealedWords((prev) => {
      const next = new Set(prev);
      if (next.has(word)) next.delete(word);
      else next.add(word);
      return next;
    });
  };

  const handleTabChange = (tabId: string) => {
    setSelectedTab(tabId);
    setRevealedWords(new Set());
  };

  const currentTest = useMemo(() => {
    if (selectedTab === "all") return null;
    return tests.find((t) => t.id === selectedTab) || null;
  }, [selectedTab, tests]);

  const displayedWords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (selectedTab === "all") {
      let list = [...allWords];
      if (query) {
        list = list.filter(
          (w) =>
            w.word.toLowerCase().includes(query) ||
            w.meaning.toLowerCase().includes(query)
        );
      }
      if (sortBy === "count") {
        list.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
      } else {
        list.sort((a, b) => a.word.localeCompare(b.word));
      }
      return list;
    } else {
      const testWords = currentTest ? currentTest.words : [];
      let list = [...testWords];
      if (query) {
        list = list.filter(
          (w) =>
            w.word.toLowerCase().includes(query) ||
            w.meaning.toLowerCase().includes(query)
        );
      }
      list.sort((a, b) => a.word.localeCompare(b.word));
      return list;
    }
  }, [selectedTab, currentTest, allWords, searchQuery, sortBy]);

  const repeatWrongsCount = useMemo(() => {
    return allWords.filter((w) => w.count > 1).length;
  }, [allWords]);

  return (
    <div className="space-y-6">
      {/* Top Navigation & Back Link */}
      <div className="flex items-center justify-between">
        <Link
          href="/student"
          className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#52525B] hover:text-[#111113] transition-colors bg-white border border-[#E5E7EB] px-3.5 py-1.5 rounded-full"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>마이페이지로 돌아가기</span>
        </Link>
        {student.class_name && (
          <span className="px-2.5 py-1 rounded-full bg-[#111113] text-white text-[11px] font-black">
            {student.class_name}
          </span>
        )}
      </div>

      {/* Header & Bento Stats */}
      <div className="bg-white rounded-[26px] border border-[#E5E7EB] p-6 sm:p-8 shadow-[0_6px_24px_-16px_rgba(17,17,19,0.1)] space-y-6">
        <div>
          <p className="section-header">01 / VOCABULARY ARCHIVE</p>
          <div className="flex flex-wrap items-center gap-2.5 mt-2">
            <h1 className="text-[28px] sm:text-[34px] font-black text-[#111113] tracking-[-0.035em] leading-none">
              단어 오답 아카이브
            </h1>
            <span className="text-[12.5px] font-extrabold bg-[#F4F5F7] text-[#111113] border border-[#E5E7EB] px-3 py-0.5 rounded-full">
              {displayName} 학생
            </span>
          </div>
          <p className="text-[13.5px] text-[#52525B] font-medium mt-2">
            단어 시험에서 틀린 단어들을 시험별 또는 누적으로 확인하고 암기 테스트를 진행해보세요.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#F8F9FA] border border-[#ECEEF2] rounded-2xl p-4 flex flex-col justify-between">
            <p className="font-mono text-[10.5px] font-bold tracking-wider text-[#71717A] uppercase">
              총 누적 오답
            </p>
            <div className="mt-2 flex items-baseline gap-1 wk-nums">
              <span className="text-2xl sm:text-3xl font-black text-[#111113] font-mono">
                {allWords.length}
              </span>
              <span className="text-xs font-bold text-[#71717A]">단어</span>
            </div>
          </div>

          <div className="bg-[#F8F9FA] border border-[#ECEEF2] rounded-2xl p-4 flex flex-col justify-between">
            <p className="font-mono text-[10.5px] font-bold tracking-wider text-[#71717A] uppercase">
              기록된 시험
            </p>
            <div className="mt-2 flex items-baseline gap-1 wk-nums">
              <span className="text-2xl sm:text-3xl font-black text-[#111113] font-mono">
                {tests.length}
              </span>
              <span className="text-xs font-bold text-[#71717A]">회차</span>
            </div>
          </div>

          <div className="bg-[#FFF1F2] border border-[#FFE4E6] rounded-2xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10.5px] font-bold tracking-wider text-[#BE123C] uppercase">
                반복 오답
              </p>
              {repeatWrongsCount > 0 && <Flame className="w-3.5 h-3.5 text-[#E11D48]" />}
            </div>
            <div className="mt-2 flex items-baseline gap-1 wk-nums">
              <span className="text-2xl sm:text-3xl font-black text-[#BE123C] font-mono">
                {repeatWrongsCount}
              </span>
              <span className="text-xs font-bold text-[#BE123C]/80">단어</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[11px] font-bold text-[#71717A] tracking-wider uppercase flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#111113]" />
            <span>시험별 필터 선택</span>
          </p>
          {selectedTab !== "all" && (
            <button
              type="button"
              onClick={() => handleTabChange("all")}
              className="text-[12px] font-extrabold text-[#111113] hover:underline"
            >
              전체 누적 보기 →
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => handleTabChange("all")}
            className={`px-4 py-2 rounded-full font-bold text-[12.5px] transition-all whitespace-nowrap flex items-center gap-2 flex-shrink-0 ${
              selectedTab === "all"
                ? "bg-[#111113] text-white shadow-xs"
                : "bg-white text-[#52525B] border border-[#E5E7EB] hover:border-[#111113]"
            }`}
          >
            <span>전체 누적 단어</span>
            <span
              className={`font-mono text-[11px] px-2 py-0.5 rounded-full wk-nums ${
                selectedTab === "all" ? "bg-white/20 text-white" : "bg-[#F4F5F7] text-[#52525B]"
              }`}
            >
              {allWords.length}
            </span>
          </button>

          {tests.map((t) => {
            const isSelected = selectedTab === t.id;
            return (
              <button
                type="button"
                key={t.id}
                onClick={() => handleTabChange(t.id)}
                className={`px-4 py-2 rounded-full font-bold text-[12.5px] transition-all whitespace-nowrap flex items-center gap-2 flex-shrink-0 ${
                  isSelected
                    ? "bg-[#111113] text-white shadow-xs"
                    : "bg-white text-[#52525B] border border-[#E5E7EB] hover:border-[#111113]"
                }`}
              >
                <span>{t.title}</span>
                <span
                  className={`font-mono text-[11px] px-2 py-0.5 rounded-full wk-nums ${
                    isSelected ? "bg-white/20 text-white" : "bg-[#F4F5F7] text-[#52525B]"
                  }`}
                >
                  {t.words.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Control Toolbar */}
      <div className="bg-white rounded-[20px] p-3.5 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border border-[#E5E7EB]">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="단어(영어) 또는 뜻(한글) 검색..."
            className="w-full bg-[#F8F9FA] border border-[#E5E7EB] rounded-full pl-9 pr-4 py-2 text-sm text-[#111113] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#111113] focus:bg-white transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {selectedTab === "all" && (
            <div className="flex items-center bg-[#F1F2F5] border border-[#E5E7EB] rounded-full p-1 text-[12px] font-bold">
              <button
                type="button"
                onClick={() => setSortBy("count")}
                className={`px-3 py-1 rounded-full transition-all ${
                  sortBy === "count" ? "bg-[#111113] text-white" : "text-[#52525B]"
                }`}
              >
                오답순
              </button>
              <button
                type="button"
                onClick={() => setSortBy("alpha")}
                className={`px-3 py-1 rounded-full transition-all ${
                  sortBy === "alpha" ? "bg-[#111113] text-white" : "text-[#52525B]"
                }`}
              >
                A-Z순
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setHideMeanings(!hideMeanings);
              setRevealedWords(new Set());
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-extrabold border transition-all ${
              hideMeanings
                ? "bg-[#111113] text-white border-[#111113]"
                : "bg-[#F4F5F7] text-[#111113] border-[#E5E7EB] hover:bg-[#E5E7EB]"
            }`}
          >
            {hideMeanings ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{hideMeanings ? "뜻 가림 해제" : "뜻 가리기 (암기)"}</span>
          </button>
        </div>
      </div>

      {/* Selected Test Banner */}
      {currentTest && (
        <div className="flex items-center justify-between px-2 text-xs font-semibold text-[#52525B]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#111113]" />
            <span className="text-[#111113] font-extrabold">{currentTest.title}</span>
            {currentTest.date && (
              <span className="font-mono text-[#71717A] wk-nums">
                (
                {new Date(currentTest.date).toLocaleDateString("ko-KR", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
                )
              </span>
            )}
          </div>
          <span className="font-mono text-[#111113] font-extrabold wk-nums">
            {displayedWords.length}개 오답 단어
          </span>
        </div>
      )}

      {/* Word Cards Grid */}
      {displayedWords.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-[24px] border border-[#E5E7EB] space-y-3">
          <BookOpenCheck className="w-10 h-10 mx-auto text-[#A1A1AA]" />
          <p className="text-[15px] font-extrabold text-[#111113]">
            {searchQuery
              ? `"${searchQuery}" 검색어와 일치하는 단어가 없습니다.`
              : "등록된 단어 오답이 없습니다."}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="font-mono text-xs font-bold text-[#111113] underline"
            >
              검색어 초기화
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
          {displayedWords.map((item: any, idx: number) => {
            const word = item.word;
            const meaning = item.meaning;
            const count = item.count || 1;
            const isRepeat = count > 1;
            const isRevealed = revealedWords.has(word);
            const isHidden = hideMeanings && !isRevealed;

            return (
              <div
                key={item.id || `${word}-${idx}`}
                onClick={() => hideMeanings && toggleReveal(word)}
                className={`bg-white rounded-[20px] p-5 border transition-all duration-200 flex flex-col justify-between ${
                  isRepeat
                    ? "border-[#FECDD3] bg-[#FFF1F2]/35 hover:border-[#E11D48]"
                    : "border-[#E5E7EB] hover:border-[#111113]"
                } ${hideMeanings ? "cursor-pointer select-none active:scale-[0.98]" : ""}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[18px] sm:text-[19px] font-black text-[#111113] font-mono tracking-tight break-words">
                      {word}
                    </h3>
                    {isRepeat && (
                      <span className="flex-shrink-0 font-mono text-[10px] font-black wk-chip-rose px-2 py-0.5 rounded-full flex items-center gap-1 wk-nums">
                        <Flame className="w-2.5 h-2.5" />
                        <span>{count}회</span>
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5">
                    {isHidden ? (
                      <div className="py-1.5 px-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-center">
                        <span className="font-mono text-[11.5px] text-[#52525B] font-bold inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          <span>클릭하여 뜻 확인</span>
                        </span>
                      </div>
                    ) : (
                      <p className="text-[14px] sm:text-[14.5px] font-bold text-[#3F3F46] leading-snug break-words">
                        {meaning || "(뜻 미등록)"}
                      </p>
                    )}
                  </div>
                </div>

                {selectedTab === "all" && item.tests && item.tests.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-[#F1F2F5] flex flex-wrap gap-1.5 items-center">
                    {item.tests.map((t: any) => (
                      <span
                        key={t.id}
                        className="text-[10.5px] font-semibold text-[#52525B] bg-[#F4F5F7] border border-[#E5E7EB] px-2 py-0.5 rounded-full truncate max-w-full"
                        title={t.title}
                      >
                        {t.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Study Tip */}
      <div className="bg-white rounded-[20px] p-5 border border-[#E5E7EB] text-xs text-[#52525B] space-y-1.5">
        <p className="font-extrabold text-[#111113]">단어 암기 팁</p>
        <p>
          • <strong>&apos;뜻 가리기&apos;</strong> 버튼을 켜면 뜻이 숨겨져 셀프 테스트를 진행할 수 있습니다. 카드를 누르면 뜻이 공개됩니다.
        </p>
        <p>
          • <strong>2회 이상 오답</strong>인 단어는 붉은 배지로 강조되니 우선적으로 복습해보세요.
        </p>
      </div>
    </div>
  );
}
