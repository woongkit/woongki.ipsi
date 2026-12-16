import { NextRequest, NextResponse } from "next/server";
import { generateGeminiContent } from "@/lib/gemini";

export const maxDuration = 300;

function cleanJsonText(raw: string): string {
  let text = raw.trim();
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch) {
    text = codeBlockMatch[1].trim();
  }
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return text.substring(start, end + 1);
  }
  return text;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("pdf") as File;
    const questionsJson = formData.get("questions") as string | null;

    if (!file) {
      return NextResponse.json({ error: "PDF 파일이 없습니다." }, { status: 400 });
    }

    const questions: { question_number: number; question_text: string; question_type: string }[] =
      questionsJson ? JSON.parse(questionsJson) : [];

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");

    const questionContext =
      questions.length > 0
        ? `\n\n아래는 등록된 문제 목록입니다. 각 문제에 맞는 해설을 작성할 때 참고하세요:\n${questions
            .map((q) => `${q.question_number}번: ${q.question_text}`)
            .join("\n")}\n`
        : "";

    const prompt = `이 PDF는 영어 과제/시험의 답지(정답 및 해설지)입니다. 각 문항의 정답과 해설을 빠짐없이 추출해서 아래 JSON 형식으로 반환해주세요.${questionContext}

규칙:
- question_number: 문항 번호 (정수)
- correct_answer: 정답 (객관식은 번호 "1"~"5", 주관식은 정답 텍스트)
- explanation: 해설. PDF에 해설이 없는 문항은 문제 내용을 바탕으로 간결하고 명확한 한국어 해설을 직접 작성해주세요. (2~4문장 분량)
- question_number 오름차순으로 정렬
- 반드시 아래 JSON 형식으로만 응답할 것

반환 형식:
{
  "answers": [
    {
      "question_number": 1,
      "correct_answer": "3",
      "explanation": "해설 내용"
    }
  ]
}`;

    const response = await generateGeminiContent(
      [
        {
          inlineData: {
            mimeType: "application/pdf",
            data: base64,
          },
        },
        prompt,
      ],
      {
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 8192,
          temperature: 0.1,
        },
      }
    );

    const rawText = response.response.text();
    const jsonText = cleanJsonText(rawText);

    let parsed: { answers: any[] };
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return NextResponse.json({ error: "정답 추출에 실패했습니다. 다시 시도해주세요." }, { status: 500 });
    }

    if (!parsed.answers || !Array.isArray(parsed.answers)) {
      return NextResponse.json({ error: "올바른 형식의 답지가 아닙니다." }, { status: 500 });
    }

    return NextResponse.json({ answers: parsed.answers });
  } catch (error) {
    console.error("답지 파싱 오류:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: `답지 분석 중 오류가 발생했습니다. 상세: ${errorMessage}` },
      { status: 500 }
    );
  }
}
