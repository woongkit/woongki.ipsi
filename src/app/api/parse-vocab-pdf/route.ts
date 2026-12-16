import { NextRequest, NextResponse } from "next/server";
import { generateGeminiContent } from "@/lib/gemini";

export const maxDuration = 120;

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

    if (!file) return NextResponse.json({ error: "PDF 파일이 없습니다." }, { status: 400 });
    if (file.type !== "application/pdf") return NextResponse.json({ error: "PDF 파일만 가능합니다." }, { status: 400 });

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");

    const prompt = `이 PDF에서 영어 단어와 한국어 뜻 쌍을 모두 빠짐없이 추출해주세요.
반드시 아래 JSON 형식으로만 반환해주세요:
{
  "words": [
    {"word": "단어", "meaning": "뜻"}
  ]
}`;

    const result = await generateGeminiContent(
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

    const rawText = result.response.text();
    const text = cleanJsonText(rawText);
    const parsed = JSON.parse(text);
    if (!parsed.words) throw new Error("파싱 결과에 words 필드가 없습니다.");

    const words = (parsed.words as any[])
      .filter((w) => w.word?.trim() && w.meaning?.trim())
      .map((w) => ({ word: String(w.word).trim(), meaning: String(w.meaning).trim() }))
      .sort((a, b) => a.word.localeCompare(b.word, "en", { sensitivity: "base" }));

    return NextResponse.json({ words });
  } catch (error) {
    console.error("Vocab PDF 파싱 오류:", error);
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: `PDF 분석 실패: ${msg}` }, { status: 500 });
  }
}
