"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Check, X } from "lucide-react";

export function VocabTitleEditor({ testId, title }: { testId: string; title: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(title);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const save = async () => {
    if (!value.trim() || value.trim() === title) { setEditing(false); return; }
    setSaving(true);
    const res = await fetch(`/api/admin/vocab-tests/${testId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: value.trim() }),
    });
    setSaving(false);
    if (res.ok) {
      setEditing(false);
      router.refresh();
    } else {
      alert("저장 실패");
    }
  };

  if (!editing) {
    return (
      <button
        onClick={(e) => { e.preventDefault(); setEditing(true); }}
        className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-purple-600 transition-colors"
        title="제목 수정"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1 px-2" onClick={(e) => e.preventDefault()}>
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") setEditing(false); }}
        className="border border-purple-300 rounded px-2 py-0.5 text-sm font-semibold text-gray-800 focus:outline-none focus:ring-1 focus:ring-purple-400 w-48"
      />
      <button onClick={save} disabled={saving} className="p-1 rounded hover:bg-green-100 text-green-600">
        <Check className="w-3.5 h-3.5" />
      </button>
      <button onClick={() => { setValue(title); setEditing(false); }} className="p-1 rounded hover:bg-red-100 text-red-400">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
