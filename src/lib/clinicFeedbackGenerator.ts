// 클리닉 및 학부모 피드백 자연스러운 문장 생성기

export type HomeworkLevel = "poor" | "normal" | "excellent" | "none";
export type ClinicLevel = "poor" | "normal" | "excellent" | "none";
export type WeeklyTestLevel = "incomplete" | "poor" | "normal" | "excellent" | "none";
export type VocabLevel = "poor" | "normal" | "excellent" | "none";
export type EssayLevel = "poor" | "normal" | "excellent" | "none";
export type FollowupOption = "weekend_assignment" | "makeup_clinic" | "encourage" | "next_class" | "none";

export interface StudentFeedbackState {
  homework: HomeworkLevel;
  clinic: ClinicLevel;
  weekly: WeeklyTestLevel;
  vocab: VocabLevel;
  essay: EssayLevel;
  followup: FollowupOption;
}

export const DEFAULT_WEEKLY_NOTICE =
  "이번 주에는 모의고사 진도를 많이 나가서, 클리닉을 2회차에 걸쳐서 진행합니다.";

export const HOMEWORK_OPTIONS: { value: HomeworkLevel; label: string }[] = [
  { value: "poor", label: "미흡 (복습·과제 부족)" },
  { value: "normal", label: "보통 (기본 과제 완료)" },
  { value: "excellent", label: "우수 (성실 완수)" },
  { value: "none", label: "- 미선택 -" },
];

export const CLINIC_OPTIONS: { value: ClinicLevel; label: string }[] = [
  { value: "poor", label: "미흡 (오답정리 미비·첨삭진행)" },
  { value: "normal", label: "보통 (1:1 첨삭·개념점검)" },
  { value: "excellent", label: "우수 (자기주도 원인분석)" },
  { value: "none", label: "- 미선택 -" },
];

export const WEEKLY_OPTIONS: { value: WeeklyTestLevel; label: string }[] = [
  { value: "incomplete", label: "미완료 (시간부족·타학원 하원)" },
  { value: "poor", label: "미흡 (개념 흔들림·재시험)" },
  { value: "normal", label: "보통 (기본기 안정·응용 보완)" },
  { value: "excellent", label: "우수 (높은 이해도·우수 성적)" },
  { value: "none", label: "- 미선택 -" },
];

export const VOCAB_OPTIONS: { value: VocabLevel; label: string }[] = [
  { value: "poor", label: "미흡 (기준 미달·재시험)" },
  { value: "normal", label: "보통 (통과·혼동어휘 점검)" },
  { value: "excellent", label: "우수 (높은 암기율)" },
  { value: "none", label: "- 미선택 -" },
];

export const ESSAY_OPTIONS: { value: EssayLevel; label: string }[] = [
  { value: "poor", label: "미흡 (조건파악·영작첨삭)" },
  { value: "normal", label: "보통 (핵심파악·조건보완)" },
  { value: "excellent", label: "우수 (문법오류 없음)" },
  { value: "none", label: "- 미선택 -" },
];

export const FOLLOWUP_OPTIONS: { value: FollowupOption; label: string }[] = [
  { value: "weekend_assignment", label: "주말과제 완료 & 비대면 첨삭 당부" },
  { value: "makeup_clinic", label: "주말 보충 클리닉 참석 권장" },
  { value: "encourage", label: "가정 내 칭찬 & 격려 당부" },
  { value: "next_class", label: "다음 수업 & 클리닉 연계 지도" },
  { value: "none", label: "- 미선택 -" },
];

// 한국어 이름 조사(은/는, 이/가) 자동 변환
export function getStudentTopicName(name: string): string {
  if (!name) return "학생은";
  const cleanName = name.trim();
  const lastChar = cleanName[cleanName.length - 1];
  const code = lastChar.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const hasBatchim = (code - 0xac00) % 28 > 0;
    return hasBatchim ? `${cleanName}이는` : `${cleanName}는`;
  }
  return `${cleanName} 학생은`;
}

export function getStudentSubjectName(name: string): string {
  if (!name) return "학생이";
  const cleanName = name.trim();
  const lastChar = cleanName[cleanName.length - 1];
  const code = lastChar.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const hasBatchim = (code - 0xac00) % 28 > 0;
    return hasBatchim ? `${cleanName}이가` : `${cleanName}가`;
  }
  return `${cleanName} 학생이`;
}

export interface GenerateClinicFeedbackParams {
  teacherTitle?: string; // e.g. "입시는이쌤 김웅기T"
  weeklyNotice?: string;
  studentName: string;
  state: StudentFeedbackState;
  includeScoreTable?: boolean;
  scoreInfo?: {
    examTitle?: string;
    examDate?: string;
    score?: number;
    totalPoints?: number;
    percentage?: number;
    rank?: number | null;
    totalStudents?: number;
    avgScore?: number;
  };
}

export function generateNaturalClinicFeedback({
  teacherTitle = "입시는이쌤 김웅기T",
  weeklyNotice = DEFAULT_WEEKLY_NOTICE,
  studentName,
  state,
  includeScoreTable = false,
  scoreInfo,
}: GenerateClinicFeedbackParams): string {
  const topicName = getStudentTopicName(studentName);

  // 1. 과제 & 복습 문장
  let homeworkSentence = "";
  if (state.homework === "poor") {
    homeworkSentence = `${topicName} 전반적으로 복습이 다소 부족한 모습이었습니다. 과제 역시도 미흡한 부분이 있었습니다. 주 1회 등원하기때문에, 과제나 복습이 성실히 수행되지 않는다면, 등원시 학습이 다소 어려울 수 있습니다.`;
  } else if (state.homework === "normal") {
    homeworkSentence = `${topicName} 기본적인 과제는 충실히 이행하였으나, 일부 복습이 완벽하지 않아 보완이 필요합니다. 주 1회 등원 특성상 배운 내용을 스스로 복습하는 습관이 중요하여 지속 점검 중입니다.`;
  } else if (state.homework === "excellent") {
    homeworkSentence = `${topicName} 과제와 복습을 성실하게 완수해왔습니다. 배운 내용을 꼼꼼하게 자기 것으로 소화하고 있어 수업 이해도와 학습 태도가 매우 우수합니다.`;
  }

  // 2. 당일 클리닉 & 주간테스트 & 오답정리 결합 문장
  let clinicSection = "";

  if (state.clinic === "poor" && state.weekly === "incomplete") {
    // 사용자가 제시한 전형적인 실제 상황: 첨삭 진행했으나 시간관계상 테스트 미완료 및 오답정리 미흡
    clinicSection = `금일 전반적인 부분들에 대해서는 첨삭을 진행했으나, 시간 관계상 주간테스트는 완료하지 못하고 타학원 일정으로 하원하였습니다. 오답정리도 꼼꼼하게 되고있지 않은 편이라서, 지속적으로 1대1로 확인 후 첨삭 진행중입니다.`;
  } else {
    const parts: string[] = [];

    // 클리닉 부분
    if (state.clinic === "poor") {
      parts.push(
        `금일 전반적인 부분들에 대해서는 첨삭을 진행했으나, 오답정리가 꼼꼼하게 되고있지 않은 편이라서, 지속적으로 1대1로 확인 후 첨삭 진행중입니다.`
      );
    } else if (state.clinic === "normal") {
      parts.push(
        `금일 클리닉에서 전반적인 오답 첨삭을 진행하였으며, 부족했던 부분들에 대해 1대1로 확인하며 개념을 재점검했습니다.`
      );
    } else if (state.clinic === "excellent") {
      parts.push(
        `금일 클리닉에서는 틀린 문제에 대해 스스로 원인을 분석하고 질문하며 취약 유형을 적극적으로 첨삭 완료했습니다.`
      );
    }

    // 주간테스트 부분
    if (state.weekly === "incomplete") {
      parts.push(
        `시간 관계상 주간테스트는 완료하지 못하고 타학원 일정으로 하원하였습니다.`
      );
    } else if (state.weekly === "poor") {
      parts.push(
        `주간테스트에서 주요 핵심 문항에 대한 이해가 다소 흔들리는 부분이 있어, 필수 개념 복습과 재시험을 지도할 예정입니다.`
      );
    } else if (state.weekly === "normal") {
      parts.push(
        `주간테스트는 기본기가 안정적이나 실수를 줄이고 실전 응용력을 높이는 연습을 병행하고 있습니다.`
      );
    } else if (state.weekly === "excellent") {
      parts.push(
        `주간테스트도 끝까지 집중하여 높은 이해도를 바탕으로 우수한 성적으로 잘 마무리했습니다.`
      );
    }

    clinicSection = parts.join(" ");
  }

  // 3. 단어시험 & 서술형 보충 문장 (선택 시)
  const additionalSentences: string[] = [];
  if (state.vocab === "poor") {
    additionalSentences.push(
      `단어시험은 기준 점수에 다소 미달하여 재시험 및 주말 누적 암기 지도가 병행됩니다.`
    );
  } else if (state.vocab === "normal") {
    additionalSentences.push(
      `단어시험은 통과 기준을 충족했으나, 혼동하기 쉬운 주요 어휘는 지속적인 누적 복습이 필요합니다.`
    );
  } else if (state.vocab === "excellent") {
    additionalSentences.push(
      `단어시험도 높은 암기율로 통과하여 어휘력이 탄탄하게 뒷받침되고 있습니다.`
    );
  }

  if (state.essay === "poor") {
    additionalSentences.push(
      `서술형은 조건 충족과 영작 구조 파악에 어려움이 있어 1대1 집중 첨삭을 지도하고 있습니다.`
    );
  } else if (state.essay === "normal") {
    additionalSentences.push(
      `서술형 핵심 내용은 잘 파악했으나, 세부 문법 조건 충족을 위한 보완 지도를 다듬고 있습니다.`
    );
  } else if (state.essay === "excellent") {
    additionalSentences.push(
      `서술형 문항에서도 문법 오류 없이 조건에 맞는 문장을 정확하게 완성했습니다.`
    );
  }

  const extraSection = additionalSentences.join(" ");

  // 4. 보충 / 주말 과제 / 가정 지도 당부
  let followupSentence = "";
  if (state.followup === "weekend_assignment") {
    followupSentence = `토요일 보충도 참석이 어렵다고하여, 주말 중에 부여한 과제를 꼭 완료해서 비대면으로라도 첨삭을 받을 수 있도록 지도해주시면 감사드리겠습니다.`;
  } else if (state.followup === "makeup_clinic") {
    followupSentence = `이번 주 미비한 학습량 보완을 위해 이번 주말 보충 클리닉에 꼭 참석할 수 있도록 가정에서도 함께 지도해주시면 감사드리겠습니다.`;
  } else if (state.followup === "encourage") {
    followupSentence = `앞으로도 지금처럼 성실하고 적극적인 학습 태도를 유지할 수 있도록 가정에서도 많은 칭찬과 격려 부탁드립니다. 감사합니다.`;
  } else if (state.followup === "next_class") {
    followupSentence = `부족한 부분은 다음 수업과 클리닉에서 1대1로 확실히 보완하겠습니다. 감사합니다.`;
  }

  // 본문 문단 결합
  const paragraphs: string[] = [];

  // 1) 인사말 & 주간 안내
  const greeting = `안녕하세요. ${teacherTitle}입니다.`;
  if (weeklyNotice && weeklyNotice.trim()) {
    paragraphs.push(`${greeting}\n${weeklyNotice.trim()}`);
  } else {
    paragraphs.push(greeting);
  }

  // 2) 과제 & 복습
  if (homeworkSentence) {
    paragraphs.push(homeworkSentence);
  }

  // 3) 클리닉 & 주간테스트 & 오답정리
  const clinicCombined = [clinicSection, extraSection].filter(Boolean).join(" ");
  if (clinicCombined) {
    paragraphs.push(clinicCombined);
  }

  // 4) 보충 & 마무리 당부
  if (followupSentence) {
    paragraphs.push(followupSentence);
  }

  let finalMessage = paragraphs.join("\n\n");

  // 5) 성적표 요약 표 (선택 사항)
  if (includeScoreTable && scoreInfo) {
    const lines: string[] = [];
    if (scoreInfo.examTitle) lines.push(`[${scoreInfo.examTitle} 성적]`);
    if (scoreInfo.score !== undefined && scoreInfo.totalPoints !== undefined) {
      lines.push(
        `  · 점수: ${scoreInfo.score}점 / ${scoreInfo.totalPoints}점 (${scoreInfo.percentage || 0}%)`
      );
    }
    if (scoreInfo.rank) {
      lines.push(
        `  · 석차: ${scoreInfo.rank}위${scoreInfo.totalStudents ? ` / ${scoreInfo.totalStudents}명` : ""}`
      );
    }
    if (scoreInfo.avgScore !== undefined) {
      lines.push(`  · 반 평균: ${scoreInfo.avgScore}점`);
    }

    if (lines.length > 0) {
      finalMessage += `\n\n${lines.join("\n")}`;
    }
  }

  return finalMessage;
}
