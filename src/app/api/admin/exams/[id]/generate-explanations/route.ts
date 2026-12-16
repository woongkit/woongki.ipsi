import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { generateGeminiContent } from "@/lib/gemini";

export const maxDuration = 300;

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return req.cookies.get("admin_auth")?.value === "1" || req.cookies.get("student_id")?.value === "__admin__";
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: examId } = await params;
  const db = adminClient();

  const { data: questions, error } = await db
    .from("questions")
    .select("id, question_number, question_text, question_type, option_1, option_2, option_3, option_4, option_5, correct_answer")
    .eq("exam_id", examId)
    .neq("question_type", "vocabulary")
    .or("explanation.is.null,explanation.eq.")
    .order("question_number");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!questions || questions.length === 0) return NextResponse.json({ count: 0 });

  let updated = 0;
  for (const q of questions) {
    const optionText = [1, 2, 3, 4, 5]
      .filter((n: number) => (q as any)[`option_${n}`])
      .map((n: number) => `${n}. ${(q as any)[`option_${n}`]}`)
      .join("\n");

    const prompt = `다음 영어 시험 문제에 대한 간결한 해설을 한국어로 작성해주세요.

문제: ${q.question_text}
${optionText ? `\n보기:\n${optionText}` : ""}
정답: ${q.correct_answer}

해설만 작성하고 다른 말은 하지 마세요. 2~4문장으로 간결하게.`;

    try {
      const response = await generateGeminiContent(prompt);
      const explanation = response.response.text().trim();
      if (explanation) {
        await db.from("questions").update({ explanation }).eq("id", q.id);
        updated++;
      }
    } catch (e) {
      console.error(`[Explanations] Failed for question ${q.question_number}:`, e);
      // 개별 문제 실패 시 계속 진행
    }
  }

  return NextResponse.json({ count: updated });
}
