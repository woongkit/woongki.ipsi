"use client";

import { useId } from "react";
import type { ReactNode } from "react";

export interface ScorePoint {
  label: string;
  percentage: number;
  rank?: number;
  avgPercentage?: number;
  displayValue?: string;
  subLabel?: string;
  href?: string;
}

interface Props {
  title: string;
  data: ScorePoint[];
  summaryItems?: { label: string; value: string }[];
  summaryExtra?: ReactNode;
  trendSuffix?: string;
  rotateLabels?: boolean;
  hideTrend?: boolean;
}

export function ScoreTrendChart({
  title,
  data,
  summaryItems,
  summaryExtra,
  trendSuffix = "이전 대비",
  rotateLabels = false,
  hideTrend = false,
}: Props) {
  const uid = useId();
  const gradId = `lg${uid.replace(/[^a-z0-9]/gi, "")}`;

  if (data.length === 0) return null;

  const hasRank = data.some((d) => d.rank != null);
  const hasAvg = data.some((d) => d.avgPercentage != null);

  const avgPct = Math.round(data.reduce((s, d) => s + d.percentage, 0) / data.length);
  const bestPct = Math.max(...data.map((d) => d.percentage));
  const trendDiff =
    data.length >= 2 ? data[data.length - 1].percentage - data[data.length - 2].percentage : null;

  const SVG_H = rotateLabels ? 165 : 148;
  const TOP = hasRank ? 34 : 22;
  const BOT = rotateLabels ? 70 : 46;
  const CH = SVG_H - TOP - BOT;
  const PAD_X = 24;
  const n = data.length;
  const SW = Math.max(n * 54, 280);

  const gx = (i: number) =>
    n > 1 ? PAD_X + (i / (n - 1)) * (SW - PAD_X * 2) : SW / 2;
  const gy = (pct: number) =>
    TOP + CH * (1 - Math.min(100, Math.max(0, pct)) / 100);

  const polyPts = data.map((d, i) => `${gx(i)},${gy(d.percentage)}`).join(" ");
  const avgPolyPts = hasAvg
    ? data
        .filter((d) => d.avgPercentage != null)
        .map((d) => {
          const origIdx = data.indexOf(d);
          return `${gx(origIdx)},${gy(d.avgPercentage!)}`;
        })
        .join(" ")
    : "";

  const dotColor = (pct: number) =>
    pct >= 90 ? "#059669" : pct >= 70 ? "#111113" : "#E11D48";

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
        <p className="section-header">{title}</p>
        {hasAvg && (
          <div className="flex items-center gap-3 text-[11px] font-mono font-bold">
            <span className="flex items-center gap-1.5 text-[#111113]">
              <span className="inline-block w-3.5 h-1 bg-[#111113] rounded-full" />
              <span>내 점수</span>
            </span>
            <span className="flex items-center gap-1.5 text-[#71717A]">
              <span className="inline-block w-3.5 h-0 border-t-2 border-dashed border-[#A1A1AA]" />
              <span>반 평균</span>
            </span>
          </div>
        )}
      </div>

      {/* Summary Strip */}
      <div className="flex gap-0 mb-5 divide-x divide-[#E5E7EB] bg-[#F8F9FA] border border-[#ECEEF2] rounded-2xl py-3 wk-nums">
        {summaryItems ? (
          summaryItems.map((s) => (
            <div key={s.label} className="flex-1 text-center px-2">
              <p className="text-[11px] text-[#71717A] font-semibold mb-0.5">{s.label}</p>
              <p className="text-[18px] font-black text-[#111113] font-mono">{s.value}</p>
            </div>
          ))
        ) : (
          <>
            <div className="flex-1 text-center px-2">
              <p className="text-[11px] text-[#71717A] font-semibold mb-0.5">최고 점수</p>
              <p className="text-[18px] font-black text-[#111113] font-mono">{bestPct}%</p>
            </div>
            <div className="flex-1 text-center px-2">
              <p className="text-[11px] text-[#71717A] font-semibold mb-0.5">평균 점수</p>
              <p className="text-[18px] font-black text-[#52525B] font-mono">{avgPct}%</p>
            </div>
          </>
        )}
        {summaryExtra}
      </div>

      {/* Line Chart */}
      <div className="overflow-x-auto -mx-1 px-1">
        <svg
          width={SW}
          height={SVG_H}
          style={{ minWidth: n > 6 ? `${n * 54}px` : undefined, display: "block" }}
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#111113" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#111113" stopOpacity="1" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal guide lines */}
          {[25, 50, 75, 100].map((v) => (
            <line
              key={v}
              x1={PAD_X}
              x2={SW - PAD_X}
              y1={gy(v)}
              y2={gy(v)}
              stroke="#F1F2F5"
              strokeWidth="1"
            />
          ))}

          {/* Class Average Dashed Line */}
          {hasAvg && avgPolyPts && n > 1 && (
            <polyline
              points={avgPolyPts}
              fill="none"
              stroke="#A1A1AA"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Student Score Line */}
          {n > 1 && (
            <polyline
              points={polyPts}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Class Average Dots */}
          {hasAvg &&
            data.map((d, i) => {
              if (d.avgPercentage == null) return null;
              return (
                <circle
                  key={`avg-${i}`}
                  cx={gx(i)}
                  cy={gy(d.avgPercentage)}
                  r={2.5}
                  fill="#A1A1AA"
                />
              );
            })}

          {/* Student Dots & Labels */}
          {data.map((d, i) => {
            const x = gx(i);
            const y = gy(d.percentage);
            const color = dotColor(d.percentage);

            const inner = (
              <>
                {d.rank != null && (
                  <text
                    x={x}
                    y={y - 20}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#B45309"
                    fontWeight="800"
                    fontFamily="'Pretendard', sans-serif"
                  >
                    {d.rank}위
                  </text>
                )}
                <text
                  x={x}
                  y={y - 9}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="#111113"
                  fontWeight="800"
                  fontFamily="'Pretendard', sans-serif"
                >
                  {d.displayValue ?? `${d.percentage}%`}
                </text>
                <circle cx={x} cy={y} r={4.5} fill={color} stroke="#FFFFFF" strokeWidth="2" />
                <rect x={x - 16} y={y - 26} width={32} height={38} fill="transparent" />
                {rotateLabels ? (
                  <text
                    x={x}
                    y={SVG_H - BOT + 10}
                    textAnchor="end"
                    fontSize="9"
                    fill="#71717A"
                    fontFamily="'Pretendard', sans-serif"
                    transform={`rotate(-40, ${x}, ${SVG_H - BOT + 10})`}
                  >
                    {d.label.length > 12 ? d.label.slice(0, 12) + "…" : d.label}
                  </text>
                ) : (
                  <text
                    x={x}
                    y={SVG_H - BOT + 14}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#71717A"
                    fontFamily="'Pretendard', sans-serif"
                  >
                    {d.label}
                  </text>
                )}
                {d.subLabel && (
                  <text
                    x={x}
                    y={SVG_H - BOT + 27}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#111113"
                    fontWeight="700"
                    fontFamily="'Pretendard', sans-serif"
                  >
                    {d.subLabel}
                  </text>
                )}
              </>
            );

            return d.href ? (
              <a key={i} href={d.href} style={{ cursor: "pointer" }}>
                {inner}
              </a>
            ) : (
              <g key={i}>{inner}</g>
            );
          })}
        </svg>
      </div>

      {!hideTrend && trendDiff !== null && trendDiff !== 0 && (
        <div className="mt-3 text-center">
          <span
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11.5px] font-bold font-mono wk-nums ${
              trendDiff > 0 ? "wk-chip-live" : "wk-chip-rose"
            }`}
          >
            {trendDiff > 0 ? "▲" : "▼"} {trendSuffix}{" "}
            <span className="font-black">{Math.abs(trendDiff)}%p</span>{" "}
            {trendDiff > 0 ? "상승" : "하락"}
          </span>
        </div>
      )}
    </div>
  );
}
