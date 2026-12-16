import { GoogleGenerativeAI, GenerationConfig } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY || "";
const genAI = new GoogleGenerativeAI(apiKey);

// 안정적인 모델 우선순위 체인 (503 High Demand 등 일시적 과부하 대응)
const FALLBACK_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-flash-latest",
];

export async function generateGeminiContent(
  contents: any,
  options: {
    generationConfig?: GenerationConfig;
    maxRetriesPerModel?: number;
    systemInstruction?: string;
  } = {}
) {
  const { generationConfig, maxRetriesPerModel = 1, systemInstruction } = options;
  let lastError: any = null;

  const mergedConfig: GenerationConfig = {
    temperature: 0.1, // 구조화된 추출 작업에서 정확도 및 일관성 확보
    ...generationConfig,
  };

  for (const modelName of FALLBACK_MODELS) {
    for (let attempt = 0; attempt < maxRetriesPerModel; attempt++) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: mergedConfig,
          systemInstruction,
        });
        const result = await model.generateContent(contents);
        return result;
      } catch (err: any) {
        lastError = err;
        const msg = err?.message || String(err);
        const isTransient =
          msg.includes("503") ||
          msg.includes("high demand") ||
          msg.includes("Service Unavailable") ||
          msg.includes("429");

        if (isTransient) {
          console.warn(
            `[Gemini] Model ${modelName} transient error: ${msg}. Switching to next fallback model immediately...`
          );
          // 503/429 과부하 시 동일 모델에 지연 재시도하지 않고 다음 폴백 모델로 즉시 전환
          break;
        } else {
          // 404나 기타 오류일 경우에도 다음 모델로 전환
          break;
        }
      }
    }
  }

  throw lastError || new Error("모든 제미나이 모델 호출에 실패했습니다.");
}
