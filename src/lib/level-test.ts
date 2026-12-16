export type LevelTestGrade = "고1" | "고2" | "고3";

export interface LevelTestMcqItem {
  num: number;
  domain: "Ⅰ" | "Ⅱ" | "Ⅲ";
  domainName: "어휘" | "어법" | "독해";
  level: "G1" | "G2";
  points: number;
  answer: number; // 1 ~ 5
  topic: string;
}

export interface LevelTestQuestionResult {
  num: number;
  domain: "Ⅰ" | "Ⅱ" | "Ⅲ";
  points: number;
  studentAnswer: number | null;
  correctAnswer: number;
  isCorrect: boolean;
}

export interface LevelTestSubmission {
  id: string;
  school: string;
  grade: LevelTestGrade;
  student_name: string;
  phone: string;
  answers: Record<string, number>;
  question_results: LevelTestQuestionResult[];
  vocab_score: number;
  grammar_mcq_score: number;
  reading_score: number;
  mcq_score: number;
  grammar_written_score: number;
  syntax_written_score: number;
  written_graded: boolean;
  total_score: number;
  memo: string;
  submitted_at: string;
  updated_at: string;
}

export const LEVEL_TEST_META = {
  title: "고등 영어 4영역 진단 평가",
  subtitle: "PART 1 객관식 01–17번 답안 제출",
  mcqCount: 17,
  mcqMaxPoints: 70,
  writtenMaxPoints: 30,
  totalMaxPoints: 100,
};

// 공식 전 학년 공통 레벨테스트 PART 1 (01~17번 · 총 70점) 정답 및 배점표
// data/common.js 와 100% 동기화
export const LEVEL_TEST_MCQS: LevelTestMcqItem[] = [
  // Ⅰ. 어휘 (01~07번 · 25점)
  { num: 1, domain: "Ⅰ", domainName: "어휘", level: "G1", points: 3, answer: 1, topic: "혼동 어휘 (adopt vs. adapt)" },
  { num: 2, domain: "Ⅰ", domainName: "어휘", level: "G1", points: 3, answer: 2, topic: "양보절 문맥 형용사 (substantial)" },
  { num: 3, domain: "Ⅰ", domainName: "어휘", level: "G2", points: 3, answer: 2, topic: "혼동 어휘 (complementary)" },
  { num: 4, domain: "Ⅰ", domainName: "어휘", level: "G1", points: 4, answer: 2, topic: "내신 유의어 (inevitable = unavoidable)" },
  { num: 5, domain: "Ⅰ", domainName: "어휘", level: "G2", points: 4, answer: 1, topic: "파생어 태·품사 (misleading / transparency)" },
  { num: 6, domain: "Ⅰ", domainName: "어휘", level: "G1", points: 4, answer: 5, topic: "문맥 어휘 반의어 (weaker → stronger)" },
  { num: 7, domain: "Ⅰ", domainName: "어휘", level: "G2", points: 4, answer: 5, topic: "학평 30번 논리 어휘 (immune → vulnerable)" },

  // Ⅱ. 어법 객관식 (08~12번 · 20점, + 18번 서술형 5점 = 25점)
  { num: 8, domain: "Ⅱ", domainName: "어법", level: "G1", points: 4, answer: 4, topic: "수일치 거품 제거 (tendency ... is)" },
  { num: 9, domain: "Ⅱ", domainName: "어법", level: "G1", points: 4, answer: 3, topic: "관계부사 완전성 (which → where)" },
  { num: 10, domain: "Ⅱ", domainName: "어법", level: "G2", points: 4, answer: 2, topic: "접속사 분사구문 태 (maintaining → maintained)" },
  { num: 11, domain: "Ⅱ", domainName: "어법", level: "G1", points: 4, answer: 1, topic: "종합 어법 (strengthen / that / requiring)" },
  { num: 12, domain: "Ⅱ", domainName: "어법", level: "G2", points: 4, answer: 1, topic: "부정어 도치 (Rarely have historians)" },

  // Ⅲ. 모의고사 독해 (13~17번 · 25점)
  { num: 13, domain: "Ⅲ", domainName: "독해", level: "G1", points: 5, answer: 2, topic: "함축 의미 (시행착오 속 성장)" },
  { num: 14, domain: "Ⅲ", domainName: "독해", level: "G2", points: 5, answer: 3, topic: "빈칸 추론 (constant self-correction)" },
  { num: 15, domain: "Ⅲ", domainName: "독해", level: "G1", points: 5, answer: 3, topic: "빈칸 추론 (과도한 선택의 역설)" },
  { num: 16, domain: "Ⅲ", domainName: "독해", level: "G2", points: 5, answer: 3, topic: "글의 순서 ((B)-(C)-(A))" },
  { num: 17, domain: "Ⅲ", domainName: "독해", level: "G2", points: 5, answer: 3, topic: "문장 삽입 (③ 전환점)" },
];

export const CIRCLED_NUMS = ["", "①", "②", "③", "④", "⑤"] as const;

export function gradeLevelTestMcq(rawAnswers: Record<string, number | string>) {
  let vocabScore = 0;
  let grammarMcqScore = 0;
  let readingScore = 0;
  const normalizedAnswers: Record<string, number> = {};
  const questionResults: LevelTestQuestionResult[] = [];

  for (const q of LEVEL_TEST_MCQS) {
    const raw = rawAnswers[String(q.num)];
    const parsed = typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
    const studentAnswer = parsed >= 1 && parsed <= 5 ? parsed : null;
    if (studentAnswer !== null) {
      normalizedAnswers[String(q.num)] = studentAnswer;
    }
    const isCorrect = studentAnswer === q.answer;
    if (isCorrect) {
      if (q.domain === "Ⅰ") vocabScore += q.points;
      else if (q.domain === "Ⅱ") grammarMcqScore += q.points;
      else if (q.domain === "Ⅲ") readingScore += q.points;
    }
    questionResults.push({
      num: q.num,
      domain: q.domain,
      points: q.points,
      studentAnswer,
      correctAnswer: q.answer,
      isCorrect,
    });
  }

  const mcqScore = vocabScore + grammarMcqScore + readingScore;

  return {
    normalizedAnswers,
    questionResults,
    vocabScore,
    grammarMcqScore,
    readingScore,
    mcqScore,
  };
}

export function getLevelTestTier(grade: LevelTestGrade, totalScore: number, writtenGraded: boolean) {
  if (!writtenGraded) {
    return { label: "서술형 미채점", tone: "neutral" as const };
  }
  if (grade === "고1") {
    if (totalScore >= 80) return { label: "1등급권 (최상위)", tone: "top" as const };
    if (totalScore >= 65) return { label: "2등급 도약 (우수)", tone: "good" as const };
    if (totalScore >= 50) return { label: "기본기 확립 (중위)", tone: "mid" as const };
    return { label: "집중 기초 클리닉", tone: "alert" as const };
  }
  if (grade === "고2") {
    if (totalScore >= 85) return { label: "1등급 안정권", tone: "top" as const };
    if (totalScore >= 75) return { label: "1~2등급 도약권", tone: "good" as const };
    if (totalScore >= 60) return { label: "고1 구멍 보완", tone: "mid" as const };
    return { label: "집중 기초 재정비", tone: "alert" as const };
  }
  // 고3
  if (totalScore >= 90) return { label: "수능 1등급 기반", tone: "top" as const };
  if (totalScore >= 80) return { label: "2등급 상위 · 킬러 보완", tone: "good" as const };
  if (totalScore >= 70) return { label: "구문·논리 집중 보완", tone: "mid" as const };
  return { label: "기초 구문·어휘 긴급 보강", tone: "alert" as const };
}
