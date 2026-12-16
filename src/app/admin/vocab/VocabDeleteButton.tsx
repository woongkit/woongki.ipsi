"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, X } from "lucide-react";
import toast from "react-hot-toast";

export function VocabDeleteButton({
  testId,
  title,
}: {
  testId: string;
  title: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function openModal(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setOpen(true);
  }

  async function handleDelete() {
    setDeleting(true);
    const toastId = toast.loading("삭제 중...");
    try {
      const res = await fetch(`/api/admin/vocab-tests/${testId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success("단어시험이 삭제되었습니다.", { id: toastId });
      setOpen(false);
      router.refresh();
    } catch (e: any) {
      toast.error(e.message || "오류가 발생했습니다.", { id: toastId });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <button
        onClick={openModal}
        className="p-1.5 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors"
        title="삭제"
      >
        <Trash2 className="w-4 h-4" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-800">단어시험 삭제</h3>
              <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-gray-600">
              <span className="font-semibold text-gray-800">"{title}"</span>을(를) 삭제하면
              단어 및 오답 데이터가 모두 삭제됩니다. 이 작업은 되돌릴 수 없습니다.
            </p>

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setOpen(false)}
                className="flex-1 border border-gray-300 rounded-lg py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                취소
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg py-2 text-sm font-medium"
              >
                {deleting ? "삭제 중..." : "삭제"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
