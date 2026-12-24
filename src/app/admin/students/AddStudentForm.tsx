"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import toast from "react-hot-toast";
import { UserPlus, X } from "lucide-react";
import { WK_CLASSES, getClassDef } from "@/lib/classes";

const defaultForm = {
  name: "",
  student_code: "",
  class_name: "심학1",
  student_phone: "",
  parent_phone: "",
  first_day: "",
  tuition: "320000",
  memo: "",
};

export function AddStudentForm() {
  const router = useRouter();
  const supabase = createClient();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(defaultForm);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("이름을 입력해주세요.");
    const autoCode =
      form.student_code.trim() ||
      form.student_phone.replace(/\D/g, "").slice(-4) ||
      form.parent_phone.replace(/\D/g, "").slice(-4);
    if (!autoCode) return toast.error("로그인 코드(또는 연락처)를 입력해주세요.");

    setLoading(true);
    try {
      const { error } = await supabase.from("students").insert([
        {
          name: form.name.trim(),
          student_code: autoCode,
          class_name: form.class_name,
          student_phone: form.student_phone.trim() || null,
          parent_phone: form.parent_phone.trim() || null,
          tuition: Number(form.tuition) || getClassDef(form.class_name).defaultTuition,
          memo: form.memo.trim() || null,
          ...(form.first_day.trim()
            ? { onboarding: { isNewStudent: true, firstDay: form.first_day.trim() } }
            : {}),
        },
      ]);
      if (error) {
        if (error.code === "23505") return toast.error("이미 사용 중인 로그인 코드입니다.");
        throw error;
      }
      toast.success(`${form.name} 학생이 등록되었습니다!`);
      setForm(defaultForm);
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("등록 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <Button
        onClick={() => setOpen(true)}
        className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
      >
        <UserPlus className="w-4 h-4" /> 개별 학생 추가
      </Button>
    );
  }

  return (
    <Card className="border-indigo-200 rounded-2xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-bold">학생 개별 추가</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>이름 *</Label>
            <Input
              placeholder="김민준"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>반 *</Label>
            <select
              value={form.class_name}
              onChange={(e) => {
                const cls = e.target.value;
                setForm({
                  ...form,
                  class_name: cls,
                  tuition: String(getClassDef(cls).defaultTuition),
                });
              }}
              className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm bg-white"
            >
              {WK_CLASSES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} ({c.label})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>로그인 코드 (미입력 시 뒤 4자리)</Label>
            <Input
              placeholder="예: 1234 또는 심학1김민준"
              value={form.student_code}
              onChange={(e) => setForm({ ...form, student_code: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>학생 연락처</Label>
            <Input
              placeholder="010-1234-5678"
              value={form.student_phone}
              onChange={(e) => setForm({ ...form, student_phone: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>학부모 연락처</Label>
            <Input
              placeholder="010-9876-5432"
              value={form.parent_phone}
              onChange={(e) => setForm({ ...form, parent_phone: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>첫 등원일 (선택 · 이전 날짜 자동 제외)</Label>
            <Input
              type="date"
              value={form.first_day}
              onChange={(e) => setForm({ ...form, first_day: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>월 수강료 (원)</Label>
            <Input
              type="number"
              value={form.tuition}
              onChange={(e) => setForm({ ...form, tuition: e.target.value })}
            />
          </div>
          <div className="sm:col-span-3 space-y-1.5">
            <Label>메모 (선택)</Label>
            <Input
              placeholder="성향·목표·주의사항"
              value={form.memo}
              onChange={(e) => setForm({ ...form, memo: e.target.value })}
            />
          </div>
          <div className="sm:col-span-3 flex gap-2">
            <Button
              type="submit"
              disabled={loading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {loading ? "저장 중..." : "저장"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              취소
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
