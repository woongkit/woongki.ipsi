"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowLeft, Calculator } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getClassDef, normalizeClassName, WK_CLASSES } from "@/lib/classes";
import { WkStudentRow } from "@/lib/wk-ops";

function krw(n: number) {
  return `${Math.round(n).toLocaleString("ko-KR")}원`;
}

export default function AdminFinancePage() {
  const supabase = createClient();
  const [students, setStudents] = useState<WkStudentRow[]>([]);
  const [commissionRate, setCommissionRate] = useState(50);
  const [taxRate, setTaxRate] = useState(3.3);
  const [taCost, setTaCost] = useState(0);
  const [targetStudents, setTargetStudents] = useState(50);
  const [simExtra, setSimExtra] = useState(10);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase.from("students").select("*"),
      fetch("/api/admin/finance").then((r) => (r.ok ? r.json() : null)),
    ]).then(([{ data }, fin]) => {
      setStudents((data as WkStudentRow[]) || []);
      if (fin?.settings) {
        setCommissionRate(Number(fin.settings.commission_rate ?? 50));
        setTaxRate(Number(fin.settings.tax_rate ?? 3.3));
        setTaCost(Number(fin.settings.ta_cost_monthly ?? 0));
        setTargetStudents(Number(fin.settings.target_students ?? 50));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const byClass = WK_CLASSES.map((c) => {
      const list = students.filter((s) => normalizeClassName(s.class_name) === c.id);
      const rev = list.reduce((acc, s) => acc + (Number(s.tuition) || c.defaultTuition), 0);
      return { cls: c, count: list.length, rev };
    });
    const totalCount = students.length;
    const totalGross = byClass.reduce((a, b) => a + b.rev, 0);
    const grossShare = totalGross * (commissionRate / 100);
    const netAfterTax = Math.max(0, grossShare - taCost) * (1 - taxRate / 100);
    const avgFee = totalCount > 0 ? totalGross / totalCount : 370000;
    const simNet =
      Math.max(0, (totalGross + simExtra * avgFee) * (commissionRate / 100) - taCost) *
      (1 - taxRate / 100);
    return { byClass, totalCount, totalGross, grossShare, netAfterTax, simNet };
  }, [students, commissionRate, taxRate, taCost, simExtra]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commission_rate: commissionRate,
          tax_rate: taxRate,
          ta_cost_monthly: taCost,
          target_students: targetStudents,
        }),
      });
      if (res.ok) toast.success("정산 설정이 저장되었습니다.");
      else toast.error("저장 실패");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-indigo-600" />
            <div>
              <h1 className="text-lg font-black text-slate-900">비율제 매출 · 정산 관리</h1>
              <p className="text-xs text-slate-500">반별 재원생 수 · 예상 실수령액 · 확장 시뮬레이터</p>
            </div>
          </div>
          <Link href="/admin">
            <Button variant="outline" size="sm" className="gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> 홈
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
          <Card className="bg-white border-slate-200 rounded-2xl">
            <CardContent className="p-4">
              <div className="text-xs text-slate-500">전체 재원생</div>
              <div className="text-2xl font-black text-slate-900 mt-1">
                {stats.totalCount}명
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">목표 {targetStudents}명</div>
            </CardContent>
          </Card>
          <Card className="bg-white border-slate-200 rounded-2xl">
            <CardContent className="p-4">
              <div className="text-xs text-slate-500">월 총매출</div>
              <div className="text-2xl font-black text-slate-900 mt-1">{krw(stats.totalGross)}</div>
            </CardContent>
          </Card>
          <Card className="bg-white border-slate-200 rounded-2xl">
            <CardContent className="p-4">
              <div className="text-xs text-slate-500">정산액 ({commissionRate}%)</div>
              <div className="text-2xl font-black text-indigo-600 mt-1">{krw(stats.grossShare)}</div>
            </CardContent>
          </Card>
          <Card className="bg-slate-900 text-white rounded-2xl">
            <CardContent className="p-4">
              <div className="text-xs text-slate-400">예상 실수령 (세후 {taxRate}%)</div>
              <div className="text-2xl font-black mt-1">{krw(stats.netAfterTax)}</div>
            </CardContent>
          </Card>
        </div>

        {/* By Class */}
        <Card className="bg-white border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 text-sm font-bold">
            반별 매출 현황
          </div>
          <CardContent className="p-0 divide-y divide-slate-100 text-sm tabular-nums">
            {stats.byClass.map(({ cls, count, rev }) => (
              <div key={cls.id} className="px-5 py-3.5 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 mr-2">{cls.id}</span>
                  <span className="text-xs text-slate-500">{cls.label} · {cls.schedule}</span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-slate-900 mr-3">{count}명</span>
                  <span className="text-slate-600">{krw(rev)}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Growth Simulator */}
        <Card className="bg-white border-slate-200 rounded-2xl">
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">
                심학1·교하1 확장 시뮬레이터 (+{simExtra}명 추가 시)
              </span>
              <span className="text-lg font-black text-indigo-600 tabular-nums">
                예상 실수령 {krw(stats.simNet)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              step={1}
              value={simExtra}
              onChange={(e) => setSimExtra(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </CardContent>
        </Card>

        {/* Settings Form */}
        <Card className="bg-white border-slate-200 rounded-2xl">
          <CardContent className="p-5">
            <form onSubmit={saveSettings} className="grid sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">비율 (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">원천세 (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={taxRate}
                  onChange={(e) => setTaxRate(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">월 조교비 (원)</label>
                <input
                  type="number"
                  value={taCost}
                  onChange={(e) => setTaCost(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <Button
                type="submit"
                disabled={saving}
                className="bg-slate-900 hover:bg-slate-800 text-white h-10"
              >
                {saving ? "저장 중..." : "설정 저장"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
