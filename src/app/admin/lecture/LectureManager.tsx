"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Trash2, Video, ChevronDown, ChevronUp, Pencil, Save, X } from "lucide-react";

type Lecture = {
  id: string;
  title: string;
  video_url: string | null;
  description: string | null;
  assignment: string | null;
  created_at: string;
};

export function LectureManager({ initialLectures }: { initialLectures: Lecture[] }) {
  const router = useRouter();
  const [lectures, setLectures] = useState<Lecture[]>(initialLectures);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [assignment, setAssignment] = useState("");

  async function handleCreate() {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/lectures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, video_url: videoUrl, description, assignment }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data?.error || "등록 실패"); return; }
      setLectures((prev) => [data, ...prev]);
      setTitle(""); setVideoUrl(""); setDescription(""); setAssignment("");
      setShowForm(false);
      toast.success("강의가 등록되었습니다.");
      router.refresh();
    } catch {
      toast.error("네트워크 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`"${title}" 강의를 삭제하시겠습니까?`)) return;
    const res = await fetch(`/api/admin/lectures/${id}`, { method: "DELETE" });
    if (res.ok) {
      setLectures((prev) => prev.filter((l) => l.id !== id));
      toast.success("삭제되었습니다.");
      router.refresh();
    } else {
      toast.error("삭제에 실패했습니다.");
    }
  }

  function handleUpdate(updated: Lecture) {
    setLectures((prev) => prev.map((l) => l.id === updated.id ? updated : l));
  }

  return (
    <div className="max-w-3xl mx-auto px-5 py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Video className="w-5 h-5 text-blue-600" />
          <h1 className="text-[22px] font-black text-gray-900">강의 관리</h1>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold px-4 py-2 rounded-xl transition-colors"
        >
          <Plus className="w-4 h-4" /> 새 강의 등록
        </button>
      </div>

      {/* 등록 폼 */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 space-y-3 shadow-sm">
          <h2 className="text-[15px] font-bold text-slate-900">새 강의</h2>
          <input
            type="text"
            placeholder="강의 제목 *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
          <input
            type="url"
            placeholder="영상 링크 (YouTube 등, 선택)"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
          <textarea
            placeholder="강의 설명 (선택)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
          />
          <textarea
            placeholder="과제 내용 (선택)"
            value={assignment}
            onChange={(e) => setAssignment(e.target.value)}
            rows={3}
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
          />
          <div className="flex gap-2 pt-1">
            <button
              onClick={handleCreate}
              disabled={saving || !title.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-[13px] font-semibold px-5 py-2 rounded-xl transition-colors"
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

      {/* 강의 목록 */}
      {lectures.length === 0 ? (
        <div className="text-center py-20 text-slate-500 font-medium">
          <Video className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-[14px]">등록된 강의가 없습니다.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {lectures.map((lec) => (
            <LectureRow key={lec.id} lecture={lec} onDelete={handleDelete} onUpdate={handleUpdate} />
          ))}
        </div>
      )}
    </div>
  );
}

function LectureRow({
  lecture,
  onDelete,
  onUpdate,
}: {
  lecture: Lecture;
  onDelete: (id: string, title: string) => void;
  onUpdate: (updated: Lecture) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(lecture.title);
  const [videoUrl, setVideoUrl] = useState(lecture.video_url || "");
  const [description, setDescription] = useState(lecture.description || "");
  const [assignment, setAssignment] = useState(lecture.assignment || "");

  function startEdit() {
    setTitle(lecture.title);
    setVideoUrl(lecture.video_url || "");
    setDescription(lecture.description || "");
    setAssignment(lecture.assignment || "");
    setEditing(true);
    setOpen(true);
  }

  function cancelEdit() {
    setEditing(false);
  }

  async function handleSave() {
    if (!title.trim()) { toast.error("제목을 입력해주세요."); return; }
    setSaving(true);
    const res = await fetch(`/api/admin/lectures/${lecture.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, video_url: videoUrl, description, assignment }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { toast.error(data?.error || "수정 실패"); return; }
    onUpdate(data);
    setEditing(false);
    toast.success("수정되었습니다.");
  }

  if (editing) {
    return (
      <div className="bg-white rounded-2xl border border-blue-200 p-5 space-y-3">
        <h2 className="text-[14px] font-bold text-blue-700">강의 수정</h2>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="강의 제목 *"
          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
        <input
          type="url"
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          placeholder="영상 링크 (YouTube 등, 선택)"
          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="강의 설명 (선택)"
          rows={3}
          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
        />
        <textarea
          value={assignment}
          onChange={(e) => setAssignment(e.target.value)}
          placeholder="과제 내용 (선택)"
          rows={3}
          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-[14px] focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
        />
        <div className="flex gap-2 pt-1">
          <button
            onClick={handleSave}
            disabled={saving || !title.trim()}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-[13px] font-semibold px-5 py-2 rounded-xl transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "저장 중..." : "저장"}
          </button>
          <button
            onClick={cancelEdit}
            className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 text-[13px] font-semibold px-5 py-2 rounded-xl transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            취소
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="flex items-center gap-3 px-5 py-4">
        <div className="flex-1 min-w-0">
          <p className="font-bold text-[15px] text-slate-900 truncate">{lecture.title}</p>
          <p className="text-[12px] text-slate-500 font-medium mt-0.5">
            {new Date(lecture.created_at).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {(lecture.description || lecture.assignment || lecture.video_url) && (
            <button
              onClick={() => setOpen((v) => !v)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
          <button
            onClick={startEdit}
            className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDelete(lecture.id, lecture.title)}
            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {open && !editing && (
        <div className="px-5 pb-4 space-y-3 border-t border-slate-100 pt-3 bg-slate-50/50">
          {lecture.video_url && (
            <a href={lecture.video_url} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-blue-600 hover:underline">
              <Video className="w-3.5 h-3.5" /> 영상 링크 열기
            </a>
          )}
          {lecture.description && (
            <div>
              <p className="text-[11px] font-bold text-slate-600 mb-1">강의 설명</p>
              <p className="text-[13px] text-slate-800 whitespace-pre-wrap">{lecture.description}</p>
            </div>
          )}
          {lecture.assignment && (
            <div>
              <p className="text-[11px] font-bold text-orange-600 mb-1">과제</p>
              <p className="text-[13px] text-slate-800 whitespace-pre-wrap">{lecture.assignment}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
