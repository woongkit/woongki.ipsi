export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Users, UserPlus } from "lucide-react";
import { AddStudentForm } from "./AddStudentForm";
import { DeleteStudentButton } from "./DeleteStudentButton";
import { EditStudentButton } from "./EditStudentButton";
import { normalizeClassName } from "@/lib/classes";
import { formatKoreanShortDate, getStudentFirstDayIso } from "@/lib/wk-ops";

export default async function StudentsPage() {
  const supabase = await createClient();
  const { data: students } = await supabase
    .from("students")
    .select("*")
    .order("class_name", { ascending: true });

  const byClass: Record<string, any[]> = {};
  (students || []).forEach((s: any) => {
    const cls = s.class_name ? normalizeClassName(s.class_name) : "반 미지정";
    if (!byClass[cls]) byClass[cls] = [];
    byClass[cls].push(s);
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-600" />
            <h1 className="text-xl font-black text-slate-900">학생 관리</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/admin/onboarding">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs border-indigo-200 text-indigo-700 bg-indigo-50/50">
                <UserPlus className="w-3.5 h-3.5" /> 아카·카톡 일괄 등록 / .vcf
              </Button>
            </Link>
            <Link href="/admin">
              <Button variant="outline" size="sm" className="border-slate-300 text-slate-800 font-semibold hover:bg-slate-100">
                뒤로
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <AddStudentForm />

        <div>
          <h2 className="font-bold text-slate-900 text-base mb-3">
            전체 학생 ({(students || []).length}명)
          </h2>

          {Object.keys(byClass).length === 0 ? (
            <Card className="border-dashed border-slate-300 bg-white">
              <CardContent className="py-10 text-center text-slate-500">
                <Users className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
                <p className="font-medium text-sm">등록된 학생이 없습니다.</p>
                <p className="text-xs text-slate-400 mt-1">
                  위 [아카·카톡 일괄 등록 / .vcf] 버튼으로 엑셀이나 카톡 명단을 3초 만에 등록할 수 있습니다.
                </p>
              </CardContent>
            </Card>
          ) : (
            Object.entries(byClass).map(([cls, clsStudents]) => (
              <div key={cls} className="mb-6">
                <h3 className="text-sm font-bold text-slate-700 mb-2 px-1">
                  {cls} ({clsStudents.length}명)
                </h3>
                <Card className="border border-slate-200 shadow-sm bg-white overflow-hidden rounded-2xl">
                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-100/70 text-xs">
                          <th className="text-left py-3 px-4 font-bold text-slate-700">이름</th>
                          <th className="text-left py-3 px-4 font-bold text-slate-700">로그인 코드</th>
                          <th className="text-left py-3 px-4 font-bold text-slate-700 hidden sm:table-cell">학생 연락처</th>
                          <th className="text-left py-3 px-4 font-bold text-slate-700 hidden sm:table-cell">학부모 연락처</th>
                          <th className="text-left py-3 px-4 font-bold text-slate-700 hidden md:table-cell">첫 등원일</th>
                          <th className="text-right py-3 px-4 font-bold text-slate-700 hidden md:table-cell">원비</th>
                          <th className="py-3 px-4"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {clsStudents.map((student: any) => (
                          <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 font-bold text-slate-900">
                              {student.name}
                              {student.nickname && (
                                <span className="ml-1.5 text-[11px] text-indigo-600 font-semibold">
                                  ({student.nickname})
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700">
                              {student.student_code}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600 hidden sm:table-cell">
                              {student.student_phone || "-"}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600 hidden sm:table-cell">
                              {student.parent_phone || "-"}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 hidden md:table-cell">
                              {(() => {
                                const fdIso = getStudentFirstDayIso(student);
                                return fdIso ? (
                                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">
                                    {formatKoreanShortDate(fdIso)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                );
                              })()}
                            </td>
                            <td className="py-3 px-4 text-right text-xs text-slate-600 tabular-nums hidden md:table-cell">
                              {student.tuition ? `${Number(student.tuition).toLocaleString("ko-KR")}원` : "-"}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <EditStudentButton
                                  id={student.id}
                                  name={student.name}
                                  studentCode={student.student_code}
                                  className={student.class_name || ""}
                                  studentPhone={student.student_phone || ""}
                                  parentPhone={student.parent_phone || ""}
                                  tuition={student.tuition || 320000}
                                  firstDay={student.onboarding?.firstDay || ""}
                                />
                                <DeleteStudentButton id={student.id} name={student.name} />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
