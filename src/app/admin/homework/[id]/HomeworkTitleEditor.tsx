"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function HomeworkTitleEditor({ id, title }: { id: string; title: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(title);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  async function handleSave() {
    if (!value.trim() || value.trim() === title) { setEditing(false); return; }
    setSaving(true);
    const res = await fetch(`/api/admin/homework/${id}`, {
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
  }

  if (editing) {
    return (
      <div className="flex items-center gap-2">
        <Input
          className="text-xl font-bold h-8 py-0"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
          autoFocus
        />
        <Button size="sm" onClick={handleSave} disabled={saving}>저장</Button>
        <Button size="sm" variant="outline" onClick={() => { setValue(title); setEditing(false); }}>취소</Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <h1 className="text-xl font-bold text-gray-800">{title}</h1>
      <button
        onClick={() => setEditing(true)}
        className="text-gray-400 hover:text-gray-600 text-sm underline"
      >
        수정
      </button>
    </div>
  );
}
