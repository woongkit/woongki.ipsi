"use client";

export function PrintButton({ label = "인쇄 / PDF 저장" }: { label?: string }) {
  return (
    <button
      onClick={() => window.print()}
      className="no-print inline-flex items-center gap-2 px-4 py-2 bg-gray-800 text-gray-900 text-sm rounded-lg hover:bg-gray-700 transition-colors"
    >
      🖨️ {label}
    </button>
  );
}
