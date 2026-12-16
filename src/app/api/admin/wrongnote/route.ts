import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return req.cookies.get("admin_auth")?.value === "1";
}

// GET /api/admin/wrongnote?examId=xxx (또는 examIds=id1,id2)&studentId=xxx
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const studentId = req.nextUrl.searchParams.get("studentId");
  const examIdsParam = req.nextUrl.searchParams.get("examIds");
  const examIdParam = req.nextUrl.searchParams.get("examId");

  const rawExamIds = examIdParam ? [examIdParam] : examIdsParam?.split(",").filter(Boolean) || [];
  const examIds = rawExamIds.filter(Boolean);

  if (examIds.length === 0) {
    return NextResponse.json({ error: "examId 또는 examIds가 필요합니다." }, { status: 400 });
  }

  const db = adminClient();

  // 1. 단일 특정 학생 조회 모드 (기존 호환성 유지)
  if (studentId && studentId !== "all" && !studentId.startsWith("class:")) {
    const [{ data: student }, { data: answers }] = await Promise.all([
      db.from("students").select("id, name, class_name").eq("id", studentId).single(),
      db
        .from("submission_answers")
        .select(`
          id,
          student_answer,
          is_correct,
          submissions!inner(
            student_id,
            exam_id,
            exams!inner(
              id,
              title,
              type
            )
          ),
          questions!inner(
            id,
            question_number,
            question_text,
            question_type,
            option_1,
            option_2,
            option_3,
            option_4,
            option_5,
            correct_answer,
            explanation,
            points
          )
        `)
        .eq("submissions.student_id", studentId)
        .in("submissions.exam_id", examIds)
        .eq("is_correct", false)
        .eq("questions.question_type", "multiple_choice"),
    ]);

    if (!student) {
      return NextResponse.json({ error: "학생을 찾을 수 없습니다." }, { status: 404 });
    }

    const items = (answers || [])
      .filter((a: any) => a.questions?.question_type === "multiple_choice")
      .map((a: any) => {
        const exam = a.submissions?.exams;
        const q = a.questions;
        return {
          examTitle: exam?.title ?? "",
          examType: exam?.type ?? "",
          questionNumber: q?.question_number ?? null,
          questionText: q?.question_text ?? "",
          questionType: q?.question_type ?? "",
          option1: q?.option_1 ?? null,
          option2: q?.option_2 ?? null,
          option3: q?.option_3 ?? null,
          option4: q?.option_4 ?? null,
          option5: q?.option_5 ?? null,
          correctAnswer: q?.correct_answer ?? "",
          studentAnswer: a.student_answer ?? "",
          explanation: q?.explanation ?? "",
          points: q?.points ?? 0,
        };
      })
      .sort((a, b) => {
        if (a.examTitle !== b.examTitle) return a.examTitle.localeCompare(b.examTitle);
        return (a.questionNumber ?? 0) - (b.questionNumber ?? 0);
      });

    return NextResponse.json({
      studentName: student.name,
      items,
      students: [
        {
          studentId: student.id,
          studentName: student.name,
          className: student.class_name,
          items,
        },
      ],
    });
  }

  // 2. 전체 학생 또는 반별 일괄 조회 모드
  // 해당 시험들의 전체 제출 내역 조회
  const { data: submissions, error: subError } = await db
    .from("submissions")
    .select(`
      id,
      student_id,
      student_name,
      exam_id,
      students(
        id,
        name,
        class_name
      ),
      exams(
        id,
        title,
        type
      )
    `)
    .in("exam_id", examIds);

  if (subError) {
    return NextResponse.json({ error: subError.message }, { status: 500 });
  }

  // 특정 반 필터링 (예: studentId === "class:1반")
  const targetClass = studentId?.startsWith("class:") ? studentId.replace("class:", "") : null;
  const filteredSubmissions = (submissions || []).filter((sub: any) => {
    if (!targetClass) return true;
    const cls = sub.students?.class_name || "";
    return cls === targetClass;
  });

  const submissionIds = filteredSubmissions.map((s: any) => s.id);
  if (submissionIds.length === 0) {
    return NextResponse.json({
      totalStudents: 0,
      studentsWithWrongsCount: 0,
      totalWrongCount: 0,
      students: [],
    });
  }

  // 오답 답안 일괄 조회
  const { data: wrongAnswers, error: ansError } = await db
    .from("submission_answers")
    .select(`
      id,
      submission_id,
      student_answer,
      is_correct,
      questions!inner(
        id,
        question_number,
        question_text,
        question_type,
        option_1,
        option_2,
        option_3,
        option_4,
        option_5,
        correct_answer,
        explanation,
        points
      )
    `)
    .in("submission_id", submissionIds)
    .eq("is_correct", false)
    .eq("questions.question_type", "multiple_choice");

  if (ansError) {
    return NextResponse.json({ error: ansError.message }, { status: 500 });
  }

  // submission_id별 오답 맵핑
  const answersBySubId: Record<string, any[]> = {};
  (wrongAnswers || []).forEach((a: any) => {
    if (a.questions?.question_type !== "multiple_choice") return;
    if (!answersBySubId[a.submission_id]) answersBySubId[a.submission_id] = [];
    answersBySubId[a.submission_id].push(a);
  });

  // 학생별 데이터 구성
  const studentMap: Record<
    string,
    {
      studentId: string;
      studentName: string;
      className: string | null;
      items: any[];
    }
  > = {};

  filteredSubmissions.forEach((sub: any) => {
    const sId = sub.student_id || sub.id;
    const sName = sub.student_name;
    const cName = sub.students?.class_name || null;
    const exam = sub.exams;

    if (!studentMap[sId]) {
      studentMap[sId] = {
        studentId: sId,
        studentName: sName,
        className: cName,
        items: [],
      };
    }

    const subAnswers = answersBySubId[sub.id] || [];
    subAnswers.forEach((a: any) => {
      const q = a.questions;
      studentMap[sId].items.push({
        examTitle: exam?.title ?? "",
        examType: exam?.type ?? "",
        questionNumber: q?.question_number ?? null,
        questionText: q?.question_text ?? "",
        questionType: q?.question_type ?? "",
        option1: q?.option_1 ?? null,
        option2: q?.option_2 ?? null,
        option3: q?.option_3 ?? null,
        option4: q?.option_4 ?? null,
        option5: q?.option_5 ?? null,
        correctAnswer: q?.correct_answer ?? "",
        studentAnswer: a.student_answer ?? "",
        explanation: q?.explanation ?? "",
        points: q?.points ?? 0,
      });
    });
  });

  // 학생별 오답 문항 정렬 (시험명 -> 문제번호) 및 전체 학생 정렬 (반 -> 이름)
  const studentList = Object.values(studentMap)
    .map((s) => ({
      ...s,
      items: s.items.sort((a, b) => {
        if (a.examTitle !== b.examTitle) return a.examTitle.localeCompare(b.examTitle);
        return (a.questionNumber ?? 0) - (b.questionNumber ?? 0);
      }),
    }))
    .sort((a, b) => {
      if (a.className && b.className && a.className !== b.className) {
        return a.className.localeCompare(b.className);
      }
      return a.studentName.localeCompare(b.studentName);
    });

  const studentsWithWrongs = studentList.filter((s) => s.items.length > 0);
  const totalWrongCount = studentList.reduce((acc, s) => acc + s.items.length, 0);

  return NextResponse.json({
    totalStudents: studentList.length,
    studentsWithWrongsCount: studentsWithWrongs.length,
    totalWrongCount,
    students: studentList,
  });
}
