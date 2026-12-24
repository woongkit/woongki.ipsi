"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { WK_CLASSES } from "@/lib/classes";
import { parseFirstDayToIso } from "@/lib/wk-ops";

export function EditStudentButton({
  id,
  name,
  studentCode,
  className,
  studentPhone = "",
  parentPhone = "",
  tuition = 320000,
  firstDay = "",
}: {
  id: string;
  name: string;
  studentCode: string;
  className: string;
  studentPhone?: string;
  parentPhone?: string;
  tuition?: number;
  firstDay?: string;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(studentCode);
  const [cls, setCls] = useState(className || "심학1");
  const [sPhone, setSPhone] = useState(studentPhone || "");
  const [pPhone, setPPhone] = useState(parentPhone || "");
  const [fee, setFee] = useState(String(tuition || 320000));
  const [firstDayIso, setFirstDayIso] = useState(
    () => parseFirstDayToIso(firstDay) || ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    if (!code.trim()) { setError("로그인 코드를 입력해주세요."); return; }
    setSaving(true);
    setError("");
    const res = await fetch(`/api/admin/students/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        student_code: code.trim(),
        class_name: cls.trim(),
        student_phone: sPhone.trim(),
        parent_phone: pPhone.trim(),
        tuition: Number(fee) || 320000,
        onboarding: { firstDay: firstDayIso.trim() },
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { setError(data.error || "저장에 실패했습니다."); return; }
    setOpen(false);
    window.location.reload();
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="p-1 text-gray-400 hover:text-indigo-600 transition-colors"
        title="학생 정보 수정"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4 border border-slate-200 text-left">
            <h3 className="font-bold text-slate-900 mb-4">{name} 정보 수정</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">반</label>
                <select
                  value={cls}
                  onChange={(e) => setCls(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 font-medium bg-white"
                >
                  {WK_CLASSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id} ({c.label})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">로그인 코드</label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 font-medium bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">학생 연락처</label>
                <input
                  value={sPhone}
                  onChange={(e) => setSPhone(e.target.value)}
                  placeholder="010-0000-0000"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">학부모 연락처</label>
                <input
                  value={pPhone}
                  onChange={(e) => setPPhone(e.target.value)}
                  placeholder="010-0000-0000"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  첫 등원일 (설정 시 이전 날짜 출결·클리닉 자동 제외)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={firstDayIso}
                    onChange={(e) => setFirstDayIso(e.target.value)}
                    className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                  />
                  {firstDayIso && (
                    <button
                      type="button"
                      onClick={() => setFirstDayIso("")}
                      className="px-2.5 py-2 text-xs font-semibold text-slate-500 hover:text-slate-900 border border-slate-300 rounded-lg"
                    >
                      해제
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">월 수강료 (원)</label>
                <input
                  type="number"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
              </div>
              {error && <p className="text-xs text-rose-600 font-semibold">{error}</p>}
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => { setOpen(false); setError(""); }}
                className="flex-1 border border-slate-300 rounded-lg py-2 text-sm text-slate-700 font-semibold hover:bg-slate-100"
              >
                취소
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg py-2 text-sm font-bold disabled:opacity-50"
              >
                {saving ? "저장 중..." : "저장"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
