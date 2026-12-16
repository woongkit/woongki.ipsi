"use client";

import { useState, useRef } from "react";
import { Pencil, Trash2, Plus, X, Save, Upload, FileText, Download, Paperclip } from "lucide-react";
import toast from "react-hot-toast";

import { WK_CLASSES } from "@/lib/classes";

type ResourceFile = {
  id: string;
  file_name: string;
  file_url: string;
  file_size: number | null;
  file_type: string | null;
};

type Resource = {
  id: string;
  title: string;
  content: string | null;
  is_dorm?: boolean;
  target_class?: string | null;
  created_at: string;
  updated_at: string;
  resource_files: ResourceFile[];
};

function formatSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

function FileIcon({ type }: { type: string | null }) {
  return <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />;
}

export function ResourceManager({ initialResources }: { initialResources: Resource[] }) {
  const [resources, setResources] = useState<Resource[]>(initialResources);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  function handleCreated(r: Resource) {
    setResources((prev) => [r, ...prev]);
    setShowForm(false);
  }

  function handleUpdated(r: Resource) {
    setResources((prev) =>
      prev.map((x) =>
        x.id === r.id
          ? {
              ...x,
              title: r.title,
              content: r.content,
              target_class: r.target_class,
              updated_at: r.updated_at,
            }
          : x
      )
    );
    setEditingId(null);
  }

  function handleFileAdded(resourceId: string, files: ResourceFile[]) {
    setResources((prev) => prev.map((x) => x.id === resourceId ? { ...x, resource_files: [...x.resource_files, ...files] } : x));
  }

  function handleFileDeleted(resourceId: string, fileId: string) {
    setResources((prev) => prev.map((x) => x.id === resourceId ? { ...x, resource_files: x.resource_files.filter((f) => f.id !== fileId) } : x));
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`"${title}" 자료를 삭제하시겠습니까?`)) return;
    const res = await fetch(`/api/admin/resources/${id}`, { method: "DELETE" });
    if (res.ok) {
      setResources((prev) => prev.filter((x) => x.id !== id));
      toast.success("삭제되었습니다.");
    } else {
      toast.error("삭제 실패");
    }
  }

  return (
    <div className="space-y-4">
      {/* 새 자료 버튼 */}
      {!showForm && (
        <button
          onClick={() => { setShowForm(true); setEditingId(null); }}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" /> 새 자료 올리기
        </button>
      )}

      {/* 생성 폼 */}
      {showForm && (
        <ResourceForm
          onSave={handleCreated}
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* 자료 목록 */}
      {resources.length === 0 && !showForm ? (
        <div className="text-center py-16 text-slate-500 font-medium border border-dashed border-slate-300 rounded-2xl bg-white">
          <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">등록된 자료가 없습니다.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {resources.map((r) =>
            editingId === r.id ? (
              <ResourceForm
                key={r.id}
                initial={r}
                onSave={handleUpdated}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <ResourceRow
                key={r.id}
                resource={r}
                onEdit={() => { setEditingId(r.id); setShowForm(false); }}
                onDelete={() => handleDelete(r.id, r.title)}
                onFileAdded={(files) => handleFileAdded(r.id, files)}
                onFileDeleted={(fileId) => handleFileDeleted(r.id, fileId)}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}

// ─── 자료 생성/수정 폼 ───────────────────────────────────────────
function ResourceForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Resource;
  onSave: (r: Resource) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [targetClass, setTargetClass] = useState(initial?.target_class ?? "all");
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...selected]);
    e.target.value = "";
  };

  const removeFile = (idx: number) => setFiles((prev) => prev.filter((_, i) => i !== idx));

  const handleSubmit = async () => {
    if (!title.trim()) { toast.error("제목을 입력해주세요."); return; }
    setSaving(true);

    if (initial) {
      // 수정: 메타데이터만 PATCH (파일은 별도 업로드)
      const res = await fetch(`/api/admin/resources/${initial.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, target_class: targetClass }),
      });
      const data = await res.json();
      setSaving(false);
      if (!res.ok) { toast.error(data.error || "수정 실패"); return; }
      onSave({ ...initial, ...data });
      toast.success("수정되었습니다.");
    } else {
      // 생성: FormData
      const fd = new FormData();
      fd.append("title", title);
      fd.append("content", content);
      fd.append("target_class", targetClass);
      files.forEach((f) => fd.append("files", f));
      const res = await fetch("/api/admin/resources", { method: "POST", body: fd });
      const data = await res.json();
      setSaving(false);
      if (!res.ok) { toast.error(data.error || "등록 실패"); return; }
      onSave(data);
      toast.success("등록되었습니다.");
    }
  };

  return (
    <div className="bg-white border border-blue-200 rounded-2xl p-5 space-y-3 shadow-sm">
      <h3 className="text-sm font-bold text-blue-700">{initial ? "자료 수정" : "새 자료 올리기"}</h3>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="제목 *"
        className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
      />
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="내용 (선택)"
        rows={3}
        className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-700">공개 대상 반:</span>
        <select
          value={targetClass}
          onChange={(e) => setTargetClass(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value="all">전 반 공통</option>
          {WK_CLASSES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} 전용 ({c.label})
            </option>
          ))}
        </select>
      </div>

      {/* 파일 선택 (신규 등록 시에만) */}
      {!initial && (
        <div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 border border-dashed border-blue-300 rounded-xl px-4 py-2.5 text-sm font-semibold text-blue-600 hover:bg-blue-50 w-full justify-center transition-colors"
          >
            <Upload className="w-4 h-4" />
            파일 첨부 (여러 개 선택 가능)
          </button>
          <input ref={fileRef} type="file" multiple onChange={handleFileChange} className="hidden" />
          {files.length > 0 && (
            <ul className="mt-2 space-y-1">
              {files.map((f, i) => (
                <li key={i} className="flex items-center gap-2 text-xs text-slate-800 bg-slate-100 rounded-lg px-3 py-1.5 font-medium">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span className="flex-1 truncate">{f.name}</span>
                  <span className="text-slate-500">{formatSize(f.size)}</span>
                  <button onClick={() => removeFile(i)} className="text-slate-400 hover:text-red-500"><X className="w-3.5 h-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex gap-2 pt-1">
        <button
          onClick={handleSubmit}
          disabled={saving || !title.trim()}
          className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2 rounded-xl transition-colors"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? "저장 중..." : (initial ? "저장" : "등록")}
        </button>
        <button
          onClick={onCancel}
          className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold px-5 py-2 rounded-xl transition-colors"
        >
          <X className="w-3.5 h-3.5" /> 취소
        </button>
      </div>
    </div>
  );
}

// ─── 자료 행 ─────────────────────────────────────────────────────
function ResourceRow({
  resource,
  onEdit,
  onDelete,
  onFileAdded,
  onFileDeleted,
}: {
  resource: Resource;
  onEdit: () => void;
  onDelete: () => void;
  onFileAdded: (files: ResourceFile[]) => void;
  onFileDeleted: (fileId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleAddFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    setUploading(true);
    const fd = new FormData();
    selected.forEach((f) => fd.append("files", f));
    const res = await fetch(`/api/admin/resources/${resource.id}/files`, { method: "POST", body: fd });
    const data = await res.json();
    setUploading(false);
    e.target.value = "";
    if (!res.ok) { toast.error("파일 업로드 실패"); return; }
    onFileAdded(data);
    toast.success(`${data.length}개 파일 추가됨`);
  };

  const handleDeleteFile = async (fileId: string, fileName: string) => {
    if (!confirm(`"${fileName}" 파일을 삭제하시겠습니까?`)) return;
    const res = await fetch(`/api/admin/resources/files/${fileId}`, { method: "DELETE" });
    if (res.ok) { onFileDeleted(fileId); toast.success("파일 삭제됨"); }
    else toast.error("삭제 실패");
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden hover:border-slate-300 transition-colors shadow-sm">
      <div className="flex items-center gap-3 px-5 py-4">
        <button onClick={() => setExpanded((v) => !v)} className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-2">
            <p className="font-bold text-[15px] text-slate-900 truncate">{resource.title}</p>
            {resource.target_class && resource.target_class !== "all" && (
              <span className="flex-shrink-0 text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                {resource.target_class} 전용
              </span>
            )}
          </div>
          <p className="text-[12px] text-slate-500 font-medium mt-0.5">
            {new Date(resource.created_at).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
            {resource.resource_files.length > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 font-semibold text-slate-600">
                <Paperclip className="w-3 h-3" />
                {resource.resource_files.length}개 파일
              </span>
            )}
          </p>
        </button>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button onClick={onEdit} className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors">
            <Pencil className="w-4 h-4" />
          </button>
          <button onClick={onDelete} className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-5 pb-5 border-t border-slate-100 pt-4 space-y-4 bg-slate-50/50">
          {resource.content && (
            <p className="text-sm text-slate-800 whitespace-pre-wrap">{resource.content}</p>
          )}

          {/* 파일 목록 */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">첨부 파일</p>
            {resource.resource_files.length === 0 ? (
              <p className="text-xs text-slate-500 font-medium">첨부 파일 없음</p>
            ) : (
              <ul className="space-y-1.5">
                {resource.resource_files.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
                    <FileIcon type={f.file_type} />
                    <span className="flex-1 text-sm font-medium text-slate-800 truncate">{(f as any).name || f.file_name}</span>
                    <span className="text-xs text-slate-500 font-medium">{formatSize(f.file_size)}</span>
                    <a href={f.file_url} target="_blank" rel="noopener noreferrer"
                      className="p-1 text-slate-500 hover:text-blue-600 transition-colors">
                      <Download className="w-4 h-4" />
                    </a>
                    <button onClick={() => handleDeleteFile(f.id, f.file_name)}
                      className="p-1 text-slate-400 hover:text-rose-600 transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {/* 파일 추가 버튼 */}
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="mt-2 flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? "업로드 중..." : "파일 추가"}
            </button>
            <input ref={fileRef} type="file" multiple onChange={handleAddFiles} className="hidden" />
          </div>
        </div>
      )}
    </div>
  );
}
