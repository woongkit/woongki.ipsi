"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  Check,
  ExternalLink,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { getLocalTodayIso, WK_CLASSES } from "@/lib/classes";

type Notice = {
  id: string;
  title: string;
  content: string;
  target_class?: string | null;
  is_pinned: boolean;
  created_at: string;
};

const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

function formatTodayHomeworkTitle(targetClass: string): string {
  const iso = getLocalTodayIso();
  const [, mm, dd] = iso.split("-").map(Number);
  const d = new Date(`${iso}T12:00:00+09:00`);
  const dayKo = WEEKDAY_KO[d.getDay()] || "";
  const prefix = targetClass && targetClass !== "전체" ? `[${targetClass}] ` : "";
  return `${prefix}${mm}/${dd}(${dayKo}) 과제 안내`;
}

function sortNotices(list: Notice[]) {
  return [...list].sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

const CLASS_OPTIONS = ["전체", ...WK_CLASSES.map((c) => c.id)];

export function NoticeManager({ initialNotices }: { initialNotices: Notice[] }) {
  const router = useRouter();
  const [notices, setNotices] = useState<Notice[]>(initialNotices);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetClass, setTargetClass] = useState("전체");
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editTargetClass, setEditTargetClass] = useState("전체");
  const [editPinned, setEditPinned] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  function startEdit(notice: Notice) {
    setEditingId(notice.id);
    setEditTitle(notice.title);
    setEditContent(notice.content);
    setEditTargetClass(notice.target_class || "전체");
    setEditPinned(notice.is_pinned);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle("");
    setEditContent("");
    setEditTargetClass("전체");
    setEditPinned(false);
  }

  async function handleInsertPendingStudents(mode: "create" | "edit") {
    const cls = mode === "create" ? targetClass : editTargetClass;
    if (!cls || cls === "전체") {
      toast.error("먼저 대상 반(심학1/교하1/심학2/심학3)을 선택해 주세요.");
      return;
    }
    try {
      const res = await fetch(
        `/api/admin/class-pending?class=${encodeURIComponent(cls)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok || !data?.formattedText) {
        toast(`${cls} 반에 현재 등록된 재시험·클리닉 보완 대상자가 없습니다.`);
        return;
      }
      if (mode === "create") {
        setContent((prev) =>
          prev.trim() ? `${prev.trim()}\n\n${data.formattedText}` : data.formattedText
        );
      } else {
        setEditContent((prev) =>
          prev.trim() ? `${prev.trim()}\n\n${data.formattedText}` : data.formattedText
        );
      }
      toast.success(`${cls} 재시험·보완 대상자 ${data.totalCount}명을 본문에 반영했습니다.`);
    } catch {
      toast.error("대상자 불러오기에 실패했습니다.");
    }
  }

  async function handleCreate() {
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          target_class: targetClass === "전체" ? null : targetClass,
          is_pinned: isPinned,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "등록에 실패했습니다.");
        return;
      }
      setNotices((prev) => sortNotices([data, ...prev]));
      setTitle("");
      setContent("");
      setTargetClass("전체");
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

  async function handleUpdate(id: string) {
    if (!editTitle.trim() || !editContent.trim()) {
      toast.error("제목과 내용을 입력해주세요.");
      return;
    }
    setEditSaving(true);
    try {
      const res = await fetch(`/api/admin/notices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          content: editContent,
          target_class: editTargetClass === "전체" ? null : editTargetClass,
          is_pinned: editPinned,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "수정에 실패했습니다.");
        return;
      }
      setNotices((prev) => sortNotices(prev.map((n) => (n.id === id ? data : n))));
      cancelEdit();
      toast.success("공지사항이 수정되었습니다.");
      router.refresh();
    } catch {
      toast.error("네트워크 오류가 발생했습니다.");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("이 공지사항을 삭제하시겠습니까?")) return;
    const res = await fetch(`/api/admin/notices/${id}`, { method: "DELETE" });
    if (res.ok) {
      setNotices((prev) => prev.filter((n) => n.id !== id));
      if (editingId === id) cancelEdit();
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
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-3xl mx-auto px-5 py-8">
        {/* Back link */}
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-500 hover:text-slate-900 mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          관리자 대시보드
        </Link>

        {/* Header */}
        <div className="flex items-center justify-between mb-6 gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#111113]" />
            <div>
              <h1 className="text-[22px] font-black text-[#111113] tracking-tight">공지사항 관리</h1>
              <p className="text-[12px] text-slate-500 mt-0.5">
                과제 공지는 당일 수업 날짜 기준(예: 12/21(월) 과제 안내)으로 작성·수정할 수 있습니다.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setShowForm((v) => !v);
              if (editingId) cancelEdit();
            }}
            className="inline-flex items-center gap-1.5 bg-[#111113] hover:bg-[#27272A] text-white text-[13px] font-bold px-4 py-2.5 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            새 공지 작성
          </button>
        </div>

        {/* Create Form */}
        {showForm && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-sm space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-black text-[#111113]">새 공지사항 작성</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTitle(formatTodayHomeworkTitle(targetClass))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#111113] text-[12px] font-bold rounded-lg transition-colors cursor-pointer"
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  당일 과제 제목 채우기
                </button>
                <button
                  type="button"
                  onClick={() => handleInsertPendingStudents("create")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-950 text-[12px] font-bold rounded-lg transition-colors cursor-pointer"
                >
                  재시험·보완자 불러오기
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] font-bold text-slate-600">대상 반:</span>
              {CLASS_OPTIONS.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setTargetClass(cls)}
                  className={`px-2.5 py-1 rounded-lg text-[12px] font-bold border transition-colors cursor-pointer ${
                    targetClass === cls
                      ? "bg-[#111113] text-white border-[#111113]"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <input
                type="text"
                placeholder="제목 (예: [심학2] 12/21(월) 과제 안내)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] text-slate-900 focus:outline-none focus:border-[#111113]"
              />
              <textarea
                placeholder="내용 (링크 https://... 입력 시 학생 화면에서 자동 클릭 버튼으로 표시됩니다)"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={8}
                className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] text-slate-900 focus:outline-none focus:border-[#111113] resize-y leading-relaxed"
              />
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="accent-[#111113] w-4 h-4"
                />
                <span className="text-[13px] text-slate-700 font-semibold">상단 고정</span>
              </label>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                onClick={handleCreate}
                disabled={saving || !title.trim() || !content.trim()}
                className="bg-[#111113] hover:bg-[#27272A] disabled:opacity-50 text-white text-[13px] font-bold px-5 py-2 rounded-xl transition-colors cursor-pointer"
              >
                {saving ? "저장 중..." : "등록"}
              </button>
              <button
                onClick={() => setShowForm(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[13px] font-semibold px-5 py-2 rounded-xl transition-colors cursor-pointer"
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
          <div className="space-y-3">
            {notices.map((notice) => {
              const isEditing = editingId === notice.id;

              if (isEditing) {
                return (
                  <div
                    key={notice.id}
                    className="bg-white rounded-2xl border-2 border-[#111113] p-5 shadow-sm space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-black text-[#111113]">공지사항 수정 중</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditTitle(formatTodayHomeworkTitle(editTargetClass))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-[#111113] text-[11.5px] font-bold rounded-lg transition-colors cursor-pointer"
                        >
                          <CalendarDays className="w-3.5 h-3.5" />
                          당일 과제 제목 적용
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInsertPendingStudents("edit")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11.5px] font-bold rounded-lg transition-colors cursor-pointer"
                        >
                          재시험·보완자 불러오기
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12px] font-bold text-slate-600">대상 반:</span>
                      {CLASS_OPTIONS.map((cls) => (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => setEditTargetClass(cls)}
                          className={`px-2.5 py-1 rounded-lg text-[12px] font-bold border transition-colors cursor-pointer ${
                            editTargetClass === cls
                              ? "bg-[#111113] text-white border-[#111113]"
                              : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                          }`}
                        >
                          {cls}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="제목"
                      className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] font-bold text-slate-900 focus:outline-none focus:border-[#111113]"
                    />

                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="내용"
                      rows={12}
                      className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[13.5px] text-slate-900 focus:outline-none focus:border-[#111113] resize-y leading-relaxed"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editPinned}
                          onChange={(e) => setEditPinned(e.target.checked)}
                          className="accent-[#111113] w-4 h-4"
                        />
                        <span className="text-[13px] text-slate-700 font-semibold">상단 고정</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleUpdate(notice.id)}
                          disabled={editSaving || !editTitle.trim() || !editContent.trim()}
                          className="inline-flex items-center gap-1.5 bg-[#111113] hover:bg-[#27272A] disabled:opacity-50 text-white text-[13px] font-bold px-4 py-2 rounded-xl transition-colors cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          {editSaving ? "저장 중..." : "수정 저장"}
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[13px] font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          취소
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={notice.id}
                  className="bg-white rounded-2xl border border-slate-200 px-5 py-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {notice.is_pinned && (
                          <span className="text-[10.5px] font-bold text-white bg-[#111113] px-2 py-0.5 rounded flex-shrink-0">
                            고정
                          </span>
                        )}
                        {notice.target_class && (
                          <span className="text-[10.5px] font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded flex-shrink-0">
                            {notice.target_class}
                          </span>
                        )}
                        <p className="font-bold text-[15px] text-slate-900 break-words">
                          {notice.title}
                        </p>
                      </div>
                      <p className="text-[12px] text-slate-500 font-medium mt-1">
                        {new Date(notice.created_at).toLocaleDateString("ko-KR", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </p>
                      <p className="text-[13px] text-slate-700 mt-2 line-clamp-3 whitespace-pre-wrap leading-relaxed">
                        {notice.content}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Link
                        href={`/notice/${notice.id}`}
                        target="_blank"
                        title="게시글 보기"
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => startEdit(notice)}
                        title="수정"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-bold text-slate-700 bg-slate-100 hover:bg-[#111113] hover:text-white transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePin(notice)}
                        title={notice.is_pinned ? "고정 해제" : "상단 고정"}
                        className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                      >
                        {notice.is_pinned ? (
                          <PinOff className="w-4 h-4" />
                        ) : (
                          <Pin className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(notice.id)}
                        title="삭제"
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
