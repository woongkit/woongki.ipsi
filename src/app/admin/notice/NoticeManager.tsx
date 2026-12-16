"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Bell, Plus, Trash2, Pin, PinOff } from "lucide-react";

type Notice = {
  id: string;
  title: string;
  content: string;
  is_pinned: boolean;
  created_at: string;
};

function sortNotices(list: Notice[]) {
  return [...list].sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

export function NoticeManager({ initialNotices }: { initialNotices: Notice[] }) {
  const router = useRouter();
  const [notices, setNotices] = useState<Notice[]>(initialNotices);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleCreate() {
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, is_pinned: isPinned }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "등록에 실패했습니다.");
        return;
      }
      setNotices((prev) => sortNotices([data, ...prev]));
      setTitle("");
      setContent("");
      setIsPinned(false);
      setShowForm(false);
      toast.success("공지사항이 등록되었습니다.");
      router.refresh();
    } catch {
      toast.error("네트워크 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("이 공지사항을 삭제하시겠습니까?")) return;
    const res = await fetch(`/api/admin/notices/${id}`, { method: "DELETE" });
    if (res.ok) {
      setNotices((prev) => prev.filter((n) => n.id !== id));
      toast.success("삭제되었습니다.");
      router.refresh();
    } else {
      toast.error("삭제에 실패했습니다.");
    }
  }

  async function handleTogglePin(notice: Notice) {
    const res = await fetch(`/api/admin/notices/${notice.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_pinned: !notice.is_pinned }),
    });
    if (res.ok) {
      const data = await res.json();
      setNotices((prev) => sortNotices(prev.map((n) => (n.id === notice.id ? data : n))));
      router.refresh();
    } else {
      toast.error("변경에 실패했습니다.");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto px-5 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-purple-600" />
            <h1 className="text-[22px] font-black text-slate-900">공지사항 관리</h1>
          </div>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white text-[13px] font-semibold px-4 py-2 rounded-xl transition-colors"
          >
            <Plus className="w-4 h-4" />
            새 공지 작성
          </button>
        </div>

        {/* Create Form */}
        {showForm && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-sm">
            <h2 className="text-[15px] font-bold text-slate-900 mb-4">새 공지사항</h2>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="제목"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
              <textarea
                placeholder="내용"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={6}
                className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-400 resize-none"
              />
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="accent-purple-600 w-4 h-4"
                />
                <span className="text-[13px] text-slate-700 font-medium">상단 고정</span>
              </label>
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={handleCreate}
                disabled={saving || !title.trim() || !content.trim()}
                className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-[13px] font-semibold px-5 py-2 rounded-xl transition-colors"
              >
                {saving ? "저장 중..." : "등록"}
              </button>
              <button
                onClick={() => setShowForm(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[13px] font-semibold px-5 py-2 rounded-xl transition-colors"
              >
                취소
              </button>
            </div>
          </div>
        )}

        {/* Notices List */}
        {notices.length === 0 ? (
          <div className="text-center py-20 text-slate-500 font-medium">
            <Bell className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-[14px]">등록된 공지사항이 없습니다.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {notices.map((notice) => (
              <div
                key={notice.id}
                className="bg-white rounded-2xl border border-slate-200 px-5 py-4 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {notice.is_pinned && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded-full flex-shrink-0">
                          고정
                        </span>
                      )}
                      <p className="font-bold text-[15px] text-slate-900 truncate">
                        {notice.title}
                      </p>
                    </div>
                    <p className="text-[12px] text-slate-500 font-medium mt-0.5">
                      {new Date(notice.created_at).toLocaleDateString("ko-KR", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                    <p className="text-[13px] text-slate-700 mt-2 line-clamp-2 whitespace-pre-wrap">
                      {notice.content}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => handleTogglePin(notice)}
                      title={notice.is_pinned ? "고정 해제" : "상단 고정"}
                      className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                    >
                      {notice.is_pinned ? (
                        <PinOff className="w-4 h-4" />
                      ) : (
                        <Pin className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={() => handleDelete(notice.id)}
                      title="삭제"
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
