"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";

export type TrendPoint = {
  examTitle: string;
  examDate: string;
  score: number;
  totalPoints: number;
  percentage: number;
  rank: number | null;
  examStudentCount: number | null;
  examAvgPercentage: number | null;
};

export function drawChart(
  canvas: HTMLCanvasElement,
  studentName: string,
  className: string | null,
  rawPoints: TrendPoint[]
) {
  // 날짜 오름차순(과거 -> 최신)으로 확실하게 정렬
  const data = [...rawPoints].sort((a, b) => {
    const timeA = new Date(a.examDate).getTime() || 0;
    const timeB = new Date(b.examDate).getTime() || 0;
    return timeA - timeB;
  });
  const W = 720, H = 400;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // 배경
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // 헤더
  ctx.fillStyle = "#7c3aed";
  ctx.fillRect(0, 0, W, 52);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("WOONGKEY ENGLISH · 입시는이쌤 김웅기T", W / 2, 33);

  // 학생 이름
  ctx.textAlign = "left";
  ctx.fillStyle = "#111827";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(studentName, 32, 90);

  if (className) {
    const nameW = ctx.measureText(studentName).width;
    ctx.fillStyle = "#6b7280";
    ctx.font = "14px sans-serif";
    ctx.fillText(className, 32 + nameW + 10, 90);
  }

  // 등수 기반 통계
  const validRanks = data.filter((d) => d.rank !== null).map((d) => d.rank as number);
  const bestRank = validRanks.length > 0 ? Math.min(...validRanks) : null;
  const avgRank = validRanks.length > 0
    ? Math.round(validRanks.reduce((s, r) => s + r, 0) / validRanks.length)
    : null;

  ctx.fillStyle = "#6b7280";
  ctx.font = "12px sans-serif";
  const statsText = bestRank !== null
    ? `총 ${data.length}회 응시  ·  최고 ${bestRank}위  ·  평균 ${avgRank}위`
    : `총 ${data.length}회 응시`;
  ctx.fillText(statsText, 32, 112);

  // 구분선
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(32, 126);
  ctx.lineTo(W - 32, 126);
  ctx.stroke();

  // 차트 영역
  const CL = 40, CR = 20;
  const CT = 142, FOOTER_H = 32;
  const CB = 44;
  const CW = W - CL - CR;
  const CH = H - CT - CB - FOOTER_H;
  const n = data.length;

  if (n === 0) {
    ctx.fillStyle = "#9ca3af";
    ctx.font = "14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("이 시험의 응시 기록이 없습니다.", W / 2, CT + CH / 2);
  } else {
    // Y축: 퍼센테이지 (100% = 상단, 0% = 하단)
    const getY = (pct: number) => CT + CH * (1 - Math.min(100, Math.max(0, pct)) / 100);

    // Y축 가이드 라인 (0, 25, 50, 75, 100%)
    [0, 25, 50, 75, 100].forEach((pct) => {
      const y = getY(pct);
      ctx.strokeStyle = pct === 50 ? "#e5e7eb" : "#f3f4f6";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(CL, y);
      ctx.lineTo(CL + CW, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#9ca3af";
      ctx.font = "9px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`${pct}%`, CL - 5, y + 3);
    });

    // 포인트 위치
    const pts = data.map((d, i) => ({
      x: n > 1 ? CL + (i / (n - 1)) * CW : CL + CW / 2,
      y: getY(d.percentage),
      d,
    }));

    // 반 평균 선 (점선)
    const avgPts = pts.filter((p) => p.d.examAvgPercentage !== null);
    if (avgPts.length > 1) {
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      avgPts.forEach(({ x, d }, i) => {
        const ay = getY(d.examAvgPercentage!);
        if (i === 0) ctx.moveTo(x, ay); else ctx.lineTo(x, ay);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      // 평균 점
      avgPts.forEach(({ x, d }) => {
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(x, getY(d.examAvgPercentage!), 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 내 점수 선
    if (n > 1) {
      ctx.strokeStyle = "#7c3aed";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.setLineDash([]);
      ctx.beginPath();
      pts.forEach(({ x, y }, i) => {
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // 범례
    const legendX = CL + CW - 120;
    const legendY = CT - 14;
    ctx.fillStyle = "#7c3aed"; ctx.beginPath(); ctx.rect(legendX, legendY - 5, 16, 3); ctx.fill();
    ctx.fillStyle = "#374151"; ctx.font = "10px sans-serif"; ctx.textAlign = "left";
    ctx.fillText("나", legendX + 20, legendY);
    ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(legendX + 60, legendY - 3); ctx.lineTo(legendX + 76, legendY - 3); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#374151"; ctx.fillText("반 평균", legendX + 80, legendY);

    // 점 + 레이블
    pts.forEach(({ x, y, d }) => {
      const pct = d.percentage;
      const color = pct >= 90 ? "#10b981" : pct >= 70 ? "#7c3aed" : "#ef4444";

      // 석차 라벨 (점 위)
      if (d.rank !== null) {
        ctx.fillStyle = "#d97706";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${d.rank}위`, x, y - 20);
      }

      // 퍼센테이지 라벨
      ctx.fillStyle = "#374151";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${pct}%`, x, y - 9);

      // 점
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 날짜
      const dateStr = new Date(d.examDate).toLocaleDateString("ko-KR", { month: "short", day: "numeric" });
      ctx.fillStyle = "#9ca3af";
      ctx.font = "10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(dateStr, x, CT + CH + 16);

      // 응시 인원
      if (d.examStudentCount !== null) {
        ctx.fillStyle = "#c4b5fd";
        ctx.font = "9px sans-serif";
        ctx.fillText(`${d.examStudentCount}명`, x, CT + CH + 29);
      }
    });
  }

  // 푸터
  ctx.fillStyle = "#f9fafb";
  ctx.fillRect(0, H - FOOTER_H, W, FOOTER_H);
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, H - FOOTER_H);
  ctx.lineTo(W, H - FOOTER_H);
  ctx.stroke();
  ctx.fillStyle = "#9ca3af";
  ctx.font = "11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    `${new Date().toLocaleDateString("ko-KR")} 생성 · WOONGKEY ENGLISH`,
    W / 2,
    H - 10
  );
}

export async function fetchAndDrawStudentTrendBlob(
  studentId: string | null,
  studentName: string
): Promise<Blob | null> {
  const params = new URLSearchParams();
  if (studentId) params.set("studentId", studentId);
  else params.set("studentName", studentName);

  const res = await fetch(`/api/admin/students/trend?${params}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "추이 데이터를 불러오지 못했습니다.");
  }
  const data = await res.json();

  const canvas = document.createElement("canvas");
  drawChart(canvas, studentName, data.className || null, data.submissions || []);
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export function StudentTrendDownload({
  studentId,
  studentName,
}: {
  studentId: string | null;
  studentName: string;
}) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const blob = await fetchAndDrawStudentTrendBlob(studentId, studentName);
      if (!blob) throw new Error("이미지 생성에 실패했습니다.");

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `${studentName}_성적추이.png`;
      link.href = url;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      alert(e.message || "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className="inline-flex items-center gap-1.5 text-[13px] font-semibold px-3 py-1.5 rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50 transition-all disabled:opacity-50"
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <Download className="w-3.5 h-3.5" />
      )}
      추이 이미지
    </button>
  );
}
