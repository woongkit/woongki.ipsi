"use client";

import { useState, useEffect } from "react";
import { Check, Pencil, Trash2, Plus, X, Save } from "lucide-react";
import toast from "react-hot-toast";
import { VocabExcelImportModal } from "../VocabExcelImportModal";

type Word = { id: string; word: string; meaning: string };
type Student = { id: string; name: string; class_name: string | null; nickname: string | null };

export function WrongMarker({
  testId,
  testTitle,
  words: initialWords,
  students,
}: {
  testId: string;
  testTitle?: string;
  words: Word[];
  students: Student[];
}) {
  const [mode, setMode] = useState<"wrong" | "edit">("wrong");

  // --- 오답 체크 상태 ---
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || "");
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // --- 단어 편집 상태 ---
  const [words, setWords] = useState<Word[]>(initialWords);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editWord, setEditWord] = useState("");
  const [editMeaning, setEditMeaning] = useState("");
  const [addingNew, setAddingNew] = useState(false);
  const [newWord, setNewWord] = useState("");
  const [newMeaning, setNewMeaning] = useState("");

  useEffect(() => {
    setWords(initialWords);
  }, [initialWords]);

  const handleExcelSuccess = (addedWords: Word[]) => {
    setWords((prev) => {
      const merged = [...prev, ...addedWords];
      return merged.sort((a, b) => a.word.localeCompare(b.word, "en", { sensitivity: "base" }));
    });
  };

  // 학생 변경 시 오답 불러오기
  useEffect(() => {
    if (!selectedStudentId) return;
    setLoading(true);
    fetch(`/api/admin/vocab-tests/${testId}/wrongs?studentId=${selectedStudentId}`)
      .then((r) => r.json())
      .then((ids: string[]) => setCheckedIds(new Set(ids)))
      .catch(() => toast.error("오답 불러오기 실패"))
      .finally(() => setLoading(false));
  }, [selectedStudentId, testId]);

  const toggle = (wordId: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(wordId)) next.delete(wordId);
      else next.add(wordId);
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    const res = await fetch(`/api/admin/vocab-tests/${testId}/wrongs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: selectedStudentId, wordIds: Array.from(checkedIds) }),
    });
    setSaving(false);
    if (res.ok) toast.success("저장 완료");
    else toast.error("저장 실패");
  };

  // 단어 편집 시작
  const startEdit = (w: Word) => {
    setEditingId(w.id);
    setEditWord(w.word);
    setEditMeaning(w.meaning);
    setAddingNew(false);
  };

  // 단어 편집 저장
  const saveEdit = async (id: string) => {
    const res = await fetch(`/api/admin/vocab-words/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ word: editWord, meaning: editMeaning }),
    });
    if (!res.ok) { toast.error("수정 실패"); return; }
    setWords((prev) => prev.map((w) => w.id === id ? { ...w, word: editWord.trim(), meaning: editMeaning.trim() } : w));
    setEditingId(null);
    toast.success("수정 완료");
  };

  // 단어 삭제
  const deleteWord = async (id: string) => {
    if (!confirm("이 단어를 삭제하시겠습니까?")) return;
    const res = await fetch(`/api/admin/vocab-words/${id}`, { method: "DELETE" });
    if (!res.ok) { toast.error("삭제 실패"); return; }
    setWords((prev) => prev.filter((w) => w.id !== id));
    toast.success("삭제 완료");
  };

  // 단어 추가
  const addWord = async () => {
    if (!newWord.trim() || !newMeaning.trim()) { toast.error("단어와 뜻을 입력해주세요."); return; }
    const res = await fetch(`/api/admin/vocab-tests/${testId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ word: newWord, meaning: newMeaning }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error || "추가 실패"); return; }
    setWords((prev) => [...prev, data.word]);
    setNewWord("");
    setNewMeaning("");
    setAddingNew(false);
    toast.success("단어 추가 완료");
  };

  // 반별 그룹
  const byClass: Record<string, Student[]> = {};
  students.forEach((s) => {
    const cls = s.class_name || "반 미지정";
    if (!byClass[cls]) byClass[cls] = [];
    byClass[cls].push(s);
  });

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  return (
    <div>
      {/* 모드 탭 & 엑셀 추가 액션 바 */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setMode("wrong")}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              mode === "wrong" ? "bg-white shadow-sm text-purple-700 font-semibold" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            오답 체크
          </button>
          <button
            onClick={() => setMode("edit")}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              mode === "edit" ? "bg-white shadow-sm text-purple-700 font-semibold" : "text-gray-500 hover:text-gray-700"
            }`}
          >
            단어 편집 ({words.length})
          </button>
        </div>

        <VocabExcelImportModal
          testId={testId}
          testTitle={testTitle}
          existingWords={words}
          onSuccess={handleExcelSuccess}
        />
      </div>

      {mode === "wrong" ? (
        students.length === 0 ? (
          <div className="text-center py-12 text-gray-400 bg-white border border-dashed rounded-xl">
            <p className="text-sm">등록된 학생이 없습니다.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 학생 선택 */}
            <div className="md:col-span-1">
              <p className="text-xs font-bold text-slate-700 mb-2">학생 선택</p>
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden max-h-[500px] overflow-y-auto shadow-sm">
              {Object.entries(byClass).map(([cls, clsStudents]) => (
                <div key={cls}>
                  <div className="px-3 py-1.5 bg-slate-100 text-xs font-bold text-slate-700 border-b border-slate-200">
                    {cls}
                  </div>
                  {clsStudents.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setSelectedStudentId(s.id)}
                      className={`w-full text-left px-3 py-2.5 text-sm border-b border-slate-100 transition-colors ${
                        s.id === selectedStudentId
                          ? "bg-purple-100/70 text-purple-900 font-bold"
                          : "hover:bg-slate-50 text-slate-800 font-medium"
                      }`}
                    >
                      {s.name}
                      {s.nickname && <span className="text-xs text-slate-500 font-normal ml-1">({s.nickname})</span>}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* 단어 체크 */}
          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-slate-800">
                {selectedStudent?.name}의 오답 체크
                {checkedIds.size > 0 && (
                  <span className="ml-2 text-rose-600 font-bold">({checkedIds.size}개 선택됨)</span>
                )}
              </p>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50 shadow-sm"
              >
                <Check className="w-3.5 h-3.5" />
                {saving ? "저장 중..." : "저장"}
              </button>
            </div>

            {loading ? (
              <div className="text-center py-10 text-slate-500 font-medium text-sm">불러오는 중...</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  onClick={() => {
                    const allSelected = words.every((w) => checkedIds.has(w.id));
                    setCheckedIds(allSelected ? new Set() : new Set(words.map((w) => w.id)));
                  }}
                  className="col-span-2 sm:col-span-3 text-xs font-bold py-2 px-3 rounded-xl border border-dashed border-slate-300 text-slate-600 hover:border-rose-400 hover:text-rose-700 hover:bg-rose-50 transition-colors mb-1"
                >
                  {words.every((w) => checkedIds.has(w.id)) ? "전체 해제" : "전체 선택"}
                </button>
                {words.map((w) => {
                  const isChecked = checkedIds.has(w.id);
                  return (
                    <button
                      key={w.id}
                      onClick={() => toggle(w.id)}
                      className={`text-left px-3 py-2.5 rounded-xl border text-sm transition-all shadow-sm ${
                        isChecked
                          ? "bg-rose-50 border-rose-300 text-rose-900"
                          : "bg-white border-slate-200 text-slate-800 hover:border-slate-400"
                      }`}
                    >
                      <p className={`font-bold ${isChecked ? "text-rose-700" : "text-slate-900"}`}>{w.word}</p>
                      <p className={`text-xs mt-0.5 ${isChecked ? "text-rose-600 font-medium" : "text-slate-600 font-medium"}`}>{w.meaning}</p>
                      {isChecked && <span className="text-xs font-bold text-rose-500">✗ 오답</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        )
      ) : (
        /* 단어 편집 모드 */
        <div className="max-w-xl space-y-2">
          {words.map((w) =>
            editingId === w.id ? (
              <div key={w.id} className="bg-purple-50 border border-purple-200 rounded-xl px-4 py-3 flex gap-2 items-center">
                <input
                  value={editWord}
                  onChange={(e) => setEditWord(e.target.value)}
                  className="flex-1 border border-gray-300 rounded-lg px-2 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="단어"
                />
                <input
                  value={editMeaning}
                  onChange={(e) => setEditMeaning(e.target.value)}
                  className="flex-1 border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="뜻"
                  onKeyDown={(e) => e.key === "Enter" && saveEdit(w.id)}
                />
                <button onClick={() => saveEdit(w.id)} className="p-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
                  <Save className="w-4 h-4" />
                </button>
                <button onClick={() => setEditingId(null)} className="p-1.5 border border-gray-300 text-gray-500 rounded-lg hover:bg-gray-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div key={w.id} className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between gap-2 hover:border-slate-300 shadow-sm">
                <div className="flex gap-4 flex-1 min-w-0 items-center">
                  <span className="font-bold text-slate-900 text-sm">{w.word}</span>
                  <span className="text-slate-700 text-sm truncate font-medium">{w.meaning}</span>
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <button onClick={() => startEdit(w)} className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => deleteWord(w.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )
          )}

          {/* 단어 추가 */}
          {addingNew ? (
            <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 flex gap-2 items-center">
              <input
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                autoFocus
                className="flex-1 border border-gray-300 rounded-lg px-2 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="단어"
              />
              <input
                value={newMeaning}
                onChange={(e) => setNewMeaning(e.target.value)}
                className="flex-1 border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="뜻"
                onKeyDown={(e) => e.key === "Enter" && addWord()}
              />
              <button onClick={addWord} className="p-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700">
                <Save className="w-4 h-4" />
              </button>
              <button onClick={() => { setAddingNew(false); setNewWord(""); setNewMeaning(""); }} className="p-1.5 border border-gray-300 text-gray-500 rounded-lg hover:bg-gray-100">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                onClick={() => { setAddingNew(true); setEditingId(null); }}
                className="flex-1 flex items-center justify-center gap-2 border border-dashed border-gray-300 rounded-xl py-3 text-sm text-gray-600 hover:border-purple-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
              >
                <Plus className="w-4 h-4" />
                단어 직접 추가
              </button>
              <VocabExcelImportModal
                testId={testId}
                testTitle={testTitle}
                existingWords={words}
                onSuccess={handleExcelSuccess}
                buttonText="엑셀로 일괄 추가"
                className="py-3 px-4 text-sm justify-center rounded-xl"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
