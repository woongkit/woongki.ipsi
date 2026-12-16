import { NextRequest, NextResponse } from "next/server";
import { generateGeminiContent } from "@/lib/gemini";

export const maxDuration = 300; // 최대 5분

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

// 개별 문제 객체 정제 및 배점(정수/소수점) 정밀 파싱
function parseQuestionObject(q: any): any {
  let points = 1;
  if (q.points !== undefined && q.points !== null) {
    if (typeof q.points === "number" && !isNaN(q.points)) {
      points = Math.round(q.points * 10) / 10;
    } else if (typeof q.points === "string") {
      const match = q.points.match(/(\d+(?:\.\d+)?)/);
      if (match) {
        const n = parseFloat(match[1]);
        if (!isNaN(n) && n > 0) points = Math.round(n * 10) / 10;
      }
    }
  }

  // question_text에 [3점], [2.5점], (3점), [배점 3.5] 등이 적혀있는 경우 자동 추출/보정
  let questionText = typeof q.question_text === "string" ? q.question_text : "";
  if (questionText) {
    const promptHeader = questionText.split("\n\n")[0] || questionText;
    const match = promptHeader.match(/[\(\[]\s*(?:배점\s*:?\s*)?(\d+(?:\.\d+)?)\s*점\s*[\)\]]/);
    if (match) {
      const n = parseFloat(match[1]);
      if (!isNaN(n) && n > 0 && n <= 20) {
        points = Math.round(n * 10) / 10;
      }
    }
  }

  return {
    ...q,
    points: points > 0 ? points : 1,
    question_number: Math.round(Number(q.question_number) || 1),
    question_text: questionText,
  };
}

// JSON이 중간에 잘렸을 때 완성된 문제만 추출
function recoverPartialJSON(rawText: string): { questions: any[]; isPartial: boolean } | null {
  const text = cleanJsonText(rawText);
  try {
    // 완전한 JSON 시도
    const result = JSON.parse(text);
    if (result.questions && Array.isArray(result.questions)) {
      result.questions = result.questions.map(parseQuestionObject);
      return { ...result, isPartial: false };
    }
  } catch {
    // questions 배열에서 완성된 객체들만 추출 (토큰 제한으로 중간에 잘린 경우)
    const match = text.match(/"questions"\s*:\s*\[/);
    if (!match) return null;

    const arrayStart = text.indexOf("[", match.index!);
    if (arrayStart === -1) return null;

    // 완성된 {} 객체들만 모아서 배열 재구성
    const questions: any[] = [];
    let depth = 0;
    let objStart = -1;

    for (let i = arrayStart + 1; i < text.length; i++) {
      const ch = text[i];
      if (ch === "{") {
        if (depth === 0) objStart = i;
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0 && objStart !== -1) {
          try {
            const obj = JSON.parse(text.slice(objStart, i + 1));
            questions.push(parseQuestionObject(obj));
          } catch {
            // 불완전한 객체 무시
          }
          objStart = -1;
        }
      }
    }

    return questions.length > 0 ? { questions, isPartial: true } : null;
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("pdf") as File;

    if (!file) {
      return NextResponse.json({ error: "PDF 파일이 없습니다." }, { status: 400 });
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json({ error: "PDF 파일만 업로드 가능합니다." }, { status: 400 });
    }

    const referenceText = formData.get("referenceText") as string | null;

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");

    const referenceSection = referenceText
      ? `\n\n아래는 문제의 원문(지문)입니다. 정답 추론 시 이 내용을 참고하세요:\n<원문>\n${referenceText}\n</원문>\n`
      : "";

    const prompt = `이 PDF는 영어 시험 문제지입니다. 모든 문제를 빠짐없이 추출해서 아래 JSON 형식으로 반환해주세요.${referenceSection}

규칙:
- [시험지 레이아웃]: 시험지가 좌/우 2단(2-column) 레이아웃으로 편집되어 있는 경우, 반드시 왼쪽 칼럼을 위에서 아래로 먼저 읽고 그 다음 오른쪽 칼럼을 위에서 아래로 읽어 문항 번호(1번 -> 2번 -> 3번...) 순서와 본문 지문이 뒤섞이지 않도록 주의할 것
- question_number 순서대로 오름차순으로 정렬해서 빠짐없이 모든 문제를 반환할 것
- question_type: 객관식은 "multiple_choice", 단답형/서술형은 "short_answer", 단어/뜻 쓰기는 "vocabulary"
- 객관식 보기: option_1 ~ option_5에 순서대로 넣을 것. 보기 앞의 기호나 번호(①, ②, ③, ④, ⑤ 또는 1., 2., 3., 4., 5.)는 제외하고 순수 보기 내용 텍스트만 넣을 것 (없는 번호는 빈 문자열 "")
- correct_answer: 객관식은 정답 번호("1"~"5"), 단답형/서술형은 정답 텍스트. PDF에 정답이 표시되어 있지 않더라도 문제를 직접 풀어서 가장 적절한 정답을 추론하여 채울 것
- points [배점 추출 - 매우 중요]:
  * 시험지 PDF에 표기된 각 문항의 배점(점수)을 반드시 정확하게 추출하여 숫자로 반환할 것 (예: 2, 2.5, 3, 3.1, 3.5, 4 등).
  * 배점은 보통 문제 번호 앞/뒤, 문제 발문 끝, 지문 상단/우측에 [3점], (2.5점), [3.1점], [배점 3.5점], [2점] 등의 형태로 표기되어 있습니다.
  * 소수점 배점(예: 2.5, 3.1, 2.8 등)은 절대로 정수로 반올림하지 말고 소수점 그대로 숫자로 기재할 것 (예: "points": 2.5).
  * 문제 발문에 [3점]이나 [2.5점]이 적혀 있으면 반드시 그 점수를 "points"에 넣을 것.
  * 시험지에 배점 표시가 전혀 없는 문항에 한해서만 1 또는 2로 설정할 것.
- explanation: 각 문제의 정답에 대한 간결하고 명확한 한국어 해설 (2~3문장). PDF 시험지에 해설이 적혀있지 않더라도, 왜 그 보기가 정답인지 또는 왜 그 답이 도출되는지 핵심 문법/어휘/독해 근거를 바탕으로 반드시 해설을 자동으로 작성할 것 (단, 단순 단어/뜻 암기 유형인 "vocabulary"만 빈 문자열 "" 허용)
- vocabulary 유형이면 vocabulary_items 배열에 {word, meaning} 추가
- question_text에 지문(passage)이 포함될 경우, 질문과 지문 사이에 빈 줄(\n\n)을 넣어서 구분할 것
  예: "다음 글의 내용과 일치하지 않는 것은?\n\n[지문 내용]"
- PDF에서 밑줄(underline) 처리된 단어나 구절이 있으면 <u>...</u> 태그로 감쌀 것
  예: "다음 밑줄 친 <u>feasible</u>의 의미로 가장 적절한 것은?"
- 반드시 아래 JSON 형식으로만 응답할 것

반환 형식:
{
  "questions": [
    {
      "question_number": 1,
      "question_type": "multiple_choice",
      "question_text": "다음 글의 목적으로 가장 적절한 것은?",
      "option_1": "보기1 내용",
      "option_2": "보기2 내용",
      "option_3": "보기3 내용",
      "option_4": "보기4 내용",
      "option_5": "보기5 내용",
      "correct_answer": "2",
      "explanation": "②번이 정답입니다. 본문 3번째 문장에서 ...라고 언급되었으므로 글의 내용과 일치합니다.",
      "points": 2.5,
      "vocabulary_items": []
    },
    {
      "question_number": 2,
      "question_type": "multiple_choice",
      "question_text": "다음 빈칸에 들어갈 말로 가장 적절한 것을 고르시오.",
      "option_1": "보기1 내용",
      "option_2": "보기2 내용",
      "option_3": "보기3 내용",
      "option_4": "보기4 내용",
      "option_5": "보기5 내용",
      "correct_answer": "3",
      "explanation": "③번이 정답입니다. 빈칸 앞뒤의 인과관계를 살펴보면 ...",
      "points": 3,
      "vocabulary_items": []
    }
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
          maxOutputTokens: 16384,
          temperature: 0.1,
        },
      }
    );

    const jsonText = result.response.text();
    const parsed = recoverPartialJSON(jsonText);
    if (!parsed || !parsed.questions || parsed.questions.length === 0) {
      return NextResponse.json({ error: "문제 추출에 실패했습니다. 다시 시도해주세요." }, { status: 500 });
    }

    const warning = parsed.isPartial
      ? `시험지 분량이 많아 앞부분 문제(${parsed.questions.length}문항)만 먼저 추출되었습니다. 아래 문제를 먼저 [저장]하신 후, 뒷부분 페이지를 나누어 올려주시면 번호가 자동으로 이어서 등록됩니다.`
      : undefined;

    return NextResponse.json({ ...parsed, warning });
  } catch (error) {
    console.error("PDF 파싱 오류:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: `PDF 분석 중 오류가 발생했습니다. 상세: ${errorMessage}` },
      { status: 500 }
    );
  }
}
