"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, X } from "lucide-react";
import toast from "react-hot-toast";

export function VocabCopyButton({
  testId,
  originalTitle,
  originalDate,
}: {
  testId: string;
  originalTitle: string;
  originalDate: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [testDate, setTestDate] = useState("");
  const [saving, setSaving] = useState(false);

  function openModal(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setTitle(`${originalTitle} (복사)`);
    setTestDate(originalDate ?? "");
    setOpen(true);
  }

  async function handleCopy() {
    if (!title.trim()) return toast.error("제목을 입력해주세요.");
    setSaving(true);
    const toastId = toast.loading("복사 중...");
    try {
      const res = await fetch(`/api/admin/vocab-tests/${testId}/copy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), test_date: testDate || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`복사 완료! 단어 ${data.wordCount}개`, { id: toastId });
      setOpen(false);
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "오류가 발생했습니다.", { id: toastId });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        onClick={openModal}
        className="p-1.5 rounded-lg text-gray-300 hover:text-purple-500 hover:bg-purple-50 transition-colors"
        title="복사"
      >
        <Copy className="w-4 h-4" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-800">단어시험 복사</h3>
              <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-500">
              <span className="font-medium text-gray-700">"{originalTitle}"</span>의 단어를 모두 복사합니다.
              제목을 수정하고 저장하세요.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">회차 이름 *</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="예: 2회 단어시험"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">시험 날짜 (선택)</label>
                <input
                  type="date"
                  value={testDate}
                  onChange={(e) => setTestDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setOpen(false)}
                className="flex-1 border border-gray-300 rounded-lg py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                취소
              </button>
              <button
                onClick={handleCopy}
                disabled={saving || !title.trim()}
                className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg py-2 text-sm font-medium"
              >
                {saving ? "복사 중..." : "복사 생성"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
