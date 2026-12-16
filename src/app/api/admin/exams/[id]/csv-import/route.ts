import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return (
    req.cookies.get("admin_auth")?.value === "1" ||
    req.cookies.get("student_id")?.value === "__admin__"
  );
}

// POST /api/admin/exams/[id]/csv-import
// Body: { rows: [{ identifier: string, answers: Record<string, string> }] }
// answers key = question_number as string, value = student's answer
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: examId } = await params;
  const { rows } = await req.json();

  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json({ error: "데이터가 없습니다." }, { status: 400 });
  }

  const db = adminClient();

  // 시험 + 문제 조회
  const [{ data: exam }, { data: questions }, { data: allStudents }] = await Promise.all([
    db.from("exams").select("id, title, exam_date").eq("id", examId).single(),
    db.from("questions").select("id, question_number, correct_answer, points, question_type").eq("exam_id", examId).order("question_number"),
    db.from("students").select("id, name, student_code, nickname, class_name"),
  ]);

  if (!exam) return NextResponse.json({ error: "시험을 찾을 수 없습니다." }, { status: 404 });
  if (!questions || questions.length === 0) return NextResponse.json({ error: "등록된 문제가 없습니다." }, { status: 400 });

  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
  const studentsList = allStudents || [];
  const normalize = (v?: string | null) => (v ?? "").normalize("NFC").trim().toLowerCase();
  const normalizeNoSpace = (v?: string | null) => normalize(v).replace(/\s+/g, "");

  const results: { identifier: string; status: "success" | "skipped" | "not_found"; message?: string }[] = [];

  for (const row of rows) {
    const { identifier, answers } = row as { identifier: string; answers: Record<string, string> };
    if (!identifier?.trim()) continue;

    const target = normalize(identifier);
    const targetNoSpace = normalizeNoSpace(identifier);

    // 학생 매칭: 이름 → 닉네임 → 학생코드 → 공백 제거 이름 순서로 시도
    let student: (typeof studentsList)[number] | undefined;
    const nameMatches = studentsList.filter((s) => normalize(s.name) === target);

    if (nameMatches.length > 1) {
      const candidates = nameMatches
        .map((s) => `${s.name}(${[s.class_name, s.student_code].filter(Boolean).join("/")})`)
        .join(", ");
      results.push({
        identifier,
        status: "skipped",
        message: `동명이인 존재 (${candidates}) — 닉네임 또는 학생코드로 입력해주세요`,
      });
      continue;
    } else if (nameMatches.length === 1) {
      student = nameMatches[0];
    } else {
      const nicknameMatches = studentsList.filter(
        (s) => s.nickname && normalize(s.nickname) === target
      );
      if (nicknameMatches.length > 1) {
        const candidates = nicknameMatches
          .map((s) => `${s.name}(${[s.class_name, s.student_code].filter(Boolean).join("/")})`)
          .join(", ");
        results.push({
          identifier,
          status: "skipped",
          message: `동일 닉네임 존재 (${candidates}) — 학생코드로 입력해주세요`,
        });
        continue;
      } else if (nicknameMatches.length === 1) {
        student = nicknameMatches[0];
      } else {
        student = studentsList.find(
          (s) => s.student_code && normalize(s.student_code) === target
        );
      }

      if (!student) {
        const noSpaceMatches = studentsList.filter(
          (s) => normalizeNoSpace(s.name) === targetNoSpace
        );
        if (noSpaceMatches.length > 1) {
          const candidates = noSpaceMatches
            .map((s) => `${s.name}(${[s.class_name, s.student_code].filter(Boolean).join("/")})`)
            .join(", ");
          results.push({
            identifier,
            status: "skipped",
            message: `동명이인 존재 (${candidates}) — 닉네임 또는 학생코드로 입력해주세요`,
          });
          continue;
        } else if (noSpaceMatches.length === 1) {
          student = noSpaceMatches[0];
        }
      }
    }

    if (!student) {
      results.push({ identifier, status: "not_found", message: "학생을 찾을 수 없음" });
      continue;
    }

    // 모든 답이 공란이면 미응시로 처리
    const hasAnyAnswer = Object.values(answers as Record<string, string>).some((a) => a?.trim());
    if (!hasAnyAnswer) {
      results.push({ identifier, status: "skipped", message: "미응시 (모든 답 공란)" });
      continue;
    }

    // 이미 제출된 기록 확인
    const { data: existing } = await db
      .from("submissions")
      .select("id")
      .eq("exam_id", examId)
      .eq("student_id", student.id)
      .single();

    if (existing) {
      results.push({ identifier, status: "skipped", message: "이미 제출 기록 있음 (덮어쓰려면 기존 기록 삭제 필요)" });
      continue;
    }

    // 채점
    let autoScore = 0;
    const answerRows: { question_id: string; student_answer: string; is_correct: boolean }[] = [];

    for (const q of questions) {
      const studentAnswer = (answers[String(q.question_number)] || "").trim();
      let isCorrect = false;

      if (q.question_type !== "short_answer") {
        isCorrect = studentAnswer.toLowerCase() === q.correct_answer.trim().toLowerCase();
        if (isCorrect) autoScore += q.points;
      }
      // 주관식은 is_correct=false, 나중에 essay_score로 입력

      answerRows.push({
        question_id: q.id,
        student_answer: studentAnswer || null as any,
        is_correct: isCorrect,
      });
    }

    const percentage = totalPoints > 0 ? Math.round((autoScore / totalPoints) * 100 * 10) / 10 : 0;

    // submission 생성
    const { data: newSub, error: subErr } = await db
      .from("submissions")
      .insert({
        exam_id: examId,
        student_id: student.id,
        student_name: student.name,
        score: autoScore,
        total_points: totalPoints,
        percentage,
        essay_score: 0,
        rank: null,
      })
      .select("id")
      .single();

    if (subErr || !newSub) {
      results.push({ identifier, status: "skipped", message: subErr?.message || "제출 생성 오류" });
      continue;
    }

    // submission_answers 저장
    await db.from("submission_answers").insert(
      answerRows.map((a) => ({ ...a, submission_id: newSub.id }))
    );

    results.push({ identifier, status: "success", message: `${student.name} — ${autoScore}/${totalPoints}점` });
  }

  const successCount = results.filter((r) => r.status === "success").length;
  const notFoundCount = results.filter((r) => r.status === "not_found").length;
  const skippedCount = results.filter((r) => r.status === "skipped").length;

  return NextResponse.json({ ok: true, results, successCount, notFoundCount, skippedCount });
}
