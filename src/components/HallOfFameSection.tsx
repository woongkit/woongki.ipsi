"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export interface ExamHallOfFameItem {
  exam: {
    id: string;
    title: string;
    exam_date: string;
    type?: string | null;
  };
  stats: {
    count: number;
    avg: number;
    max: number;
  };
  rankings: {
    id: string;
    student_id: string;
    student_name: string;
    score: number;
    total_points: number;
    percentage: number;
    rank: number;
    students?: {
      name: string;
      class_name: string | null;
      nickname: string | null;
      avatar_url: string | null;
    } | null;
  }[];
}

interface HallOfFameSectionProps {
  examList: ExamHallOfFameItem[];
}

export function HallOfFameSection({ examList }: HallOfFameSectionProps) {
  const [selectedId, setSelectedId] = useState<string>(examList[0]?.exam.id || "");
  const currentData = examList.find((item) => item.exam.id === selectedId) || examList[0];

  if (!currentData) return null;

  const { exam, stats, rankings } = currentData;

  return (
    <section id="hall-of-fame" className="pt-24 sm:pt-36">
      <div className="jp-container">
        {/* Swiss Section Header */}
        <div className="flex items-center justify-between pb-6 border-b border-[#DDDDDD] gap-4 flex-wrap">
          <span className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
            03 / HALL OF FAME
          </span>
          <div className="flex items-center gap-6">
            <span className="inline-flex items-center justify-center px-3 py-2 bg-[#111113] text-white text-[12px] wk-nums">
              {examList.length}
            </span>
            <Link
              href={`/archive/${exam.id}`}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#111113] hover:opacity-70 transition-opacity"
            >
              <span>전체 순위</span>
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </div>

        {/* 3 Tall Pure-White Editorial Score Columns (1:1 Juice AI) */}
        <div className="pt-9 grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { en: "PARTICIPANTS", ko: "응시 인원", value: `${stats.count}`, unit: "명" },
            { en: "AVERAGE SCORE", ko: "평균 점수", value: `${stats.avg}`, unit: "점" },
            { en: "TOP SCORE", ko: "최고 점수", value: `${stats.max}`, unit: "점" },
          ].map((col) => (
            <div
              key={col.en}
              className="bg-white md:min-h-[300px] py-6 md:py-8 md:px-4 flex flex-row md:flex-col items-end md:items-stretch justify-between border-b border-[#DDDDDD]"
            >
              <div>
                <div className="text-[12px] tracking-[0.05em] uppercase text-[#777777]">
                  {col.en}
                </div>
                <div className="text-[12px] text-[#777777] mt-1">{col.ko}</div>
              </div>
              <div className="md:mt-auto text-right md:text-left">
                <div className="jp-score-digit">{col.value}</div>
                <div className="text-[14px] text-[#777777] mt-2">{col.unit}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Top 5 Hairline Leaderboard (1:1 Juice AI) */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-[260px_1fr_200px] gap-5 items-start">
          <div className="wk-display text-[16px] text-[#111113]">TOP 5</div>

          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <span className="text-[12px] tracking-[0.06em] uppercase text-[#777777]">
                LEADERBOARD
              </span>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                aria-label="시험 선택"
                className="text-[15px] text-[#111113] bg-transparent border-0 border-b border-[#DDDDDD] focus:border-[#111113] py-1 pr-6 outline-none cursor-pointer wk-nums"
              >
                {examList.map((item) => (
                  <option key={item.exam.id} value={item.exam.id}>
                    {item.exam.title}
                  </option>
                ))}
              </select>
            </div>

            {rankings.length > 0 ? (
              <div className="w-full" role="table" aria-label="상위 5명 성적 순위">
                <div
                  className="grid grid-cols-[64px_1fr_110px] gap-3 pb-3 border-b border-[#DDDDDD] text-[12px] text-[#777777]"
                  role="row"
                >
                  <span role="columnheader">순위</span>
                  <span role="columnheader">학생</span>
                  <span role="columnheader" className="text-right">
                    점수
                  </span>
                </div>

                {rankings.map((r) => {
                  const st = r.students as any;
                  const displayName = st?.nickname || r.student_name;
                  return (
                    <div
                      key={r.id}
                      role="row"
                      className="grid grid-cols-[64px_1fr_110px] gap-3 items-center py-4.5 border-b border-[#EEEEEE] group"
                    >
                      <span className="wk-display text-[12px] text-[#777777] wk-nums" role="cell">
                        {r.rank}
                      </span>
                      <div className="min-w-0" role="cell">
                        <span className="block text-[20px] sm:text-[24px] font-semibold text-[#111113] group-hover:translate-x-1 transition-transform truncate">
                          {displayName}
                        </span>
                        {st?.class_name && (
                          <span className="text-[11px] text-[#888888]">{st.class_name}</span>
                        )}
                      </div>
                      <span
                        className="text-right wk-display text-[16px] text-[#111113] wk-nums"
                        role="cell"
                      >
                        {r.score}
                        <span className="text-[12px] text-[#888888]">/{r.total_points}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 border-b border-[#EEEEEE] text-[14px] text-[#777777]">
                아직 응시 기록이 없습니다.
              </div>
            )}
          </div>

          <div className="hidden lg:block" />
        </div>
      </div>
    </section>
  );
}
