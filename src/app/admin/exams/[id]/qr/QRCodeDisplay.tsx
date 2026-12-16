"use client";

import { useEffect, useRef } from "react";
import QRCode from "qrcode";

export function QRCodeDisplay({ examId }: { examId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const url = `${window.location.origin}/exam/${examId}`;
    QRCode.toCanvas(canvasRef.current, url, {
      width: 280,
      margin: 2,
      color: { dark: "#1e3a5f", light: "#ffffff" },
    });
  }, [examId]);

  return (
    <div className="border-4 border-blue-100 rounded-2xl p-4 bg-white shadow-md">
      <canvas ref={canvasRef} />
    </div>
  );
}
