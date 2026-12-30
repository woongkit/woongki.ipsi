export type OmrClassId = "심학1" | "교하1" | "심학2" | "심학3";

export const OMR_CLASS_OPTIONS: OmrClassId[] = ["심학2", "심학1", "교하1", "심학3"];

export const CIRCLED_NUMS = ["", "①", "②", "③", "④", "⑤"] as const;

export interface OmrQuestion {
  num: number;
  answer: number;
  points: number;
  type: string;
  source?: string;
  unit?: string;
  day?: string;
  section?: string;
  rationale?: string;
}

export interface OmrExamSet {
  key: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  targetClasses: OmrClassId[];
  defaultClass: OmrClassId;
  supportsDayFilter: boolean;
  dayOptions?: string[];
  questions: OmrQuestion[];
}

export interface OmrQuestionResult {
  num: number;
  studentAnswer: number | null;
  correctAnswer: number;
  isCorrect: boolean;
  points: number;
  type: string;
  source?: string;
  day?: string;
  section?: string;
}

export interface OmrSubmissionRow {
  id: string;
  exam_key: string;
  exam_title: string;
  scope_label: string;
  class_name: string;
  student_name: string;
  answers: Record<string, number>;
  question_results: OmrQuestionResult[];
  total_questions: number;
  answered_count: number;
  correct_count: number;
  wrong_count: number;
  score: number;
  max_score: number;
  percentage: number;
  wrong_numbers: number[];
  submitted_at: string;
}

const MT_G2_MINI_01_QUESTIONS: OmrQuestion[] = [
  {
    "num": 1,
    "answer": 3,
    "points": 2,
    "type": "글의 목적",
    "source": "2026년 9월 18번",
    "rationale": "학교 홍보 책자 인쇄 비용을 문의하려고 (we would like to ask you how much it would cost)"
  },
  {
    "num": 2,
    "answer": 2,
    "points": 2,
    "type": "심경 변화",
    "source": "2024년 9월 19번",
    "rationale": "nervous → relieved (uneasy, trembling voice → burden vanished, stretched out with comfort)"
  },
  {
    "num": 3,
    "answer": 4,
    "points": 2,
    "type": "글의 요지",
    "source": "2024년 10월 22번",
    "rationale": "측정은 이미 정립된 이론들을 토대로 값을 구하는 과정이다"
  },
  {
    "num": 4,
    "answer": 2,
    "points": 2,
    "type": "글의 주제",
    "source": "2026년 3월 23번",
    "rationale": "purposeful lighting for shaping scenes and shifts in performance"
  },
  {
    "num": 5,
    "answer": 2,
    "points": 3,
    "type": "어법",
    "source": "2026년 6월 29번",
    "rationale": "② producing → produced (주어 Mailed-out coupons의 본동사 자리)"
  },
  {
    "num": 6,
    "answer": 5,
    "points": 3,
    "type": "문맥상 어휘",
    "source": "2025년 10월 30번",
    "rationale": "⑤ rejecting → accepting (가족의 존재에서 기인하는 불평등을 받아들이면서)"
  },
  {
    "num": 7,
    "answer": 3,
    "points": 3,
    "type": "빈칸 추론",
    "source": "2026년 9월 34번",
    "rationale": "accumulate over time but are not apparent day to day"
  },
  {
    "num": 8,
    "answer": 4,
    "points": 3,
    "type": "빈칸 추론",
    "source": "2026년 3월 34번",
    "rationale": "recognise silence not as an absence but as meaningful data"
  },
  {
    "num": 9,
    "answer": 3,
    "points": 2,
    "type": "흐름과 무관한 문장",
    "source": "2026년 6월 35번",
    "rationale": "③ 배경·창작자·역사적 맥락의 영향을 받지 않고 보아야 한다는 문장은 글의 흐름과 반대"
  },
  {
    "num": 10,
    "answer": 5,
    "points": 2,
    "type": "문장 삽입",
    "source": "2026년 6월 38번",
    "rationale": "⑤ 탈감각화(desensitization) 직후 '이 문제적 과정의 다음 단계(The next step)'로 연결"
  },
  {
    "num": 11,
    "answer": 1,
    "points": 2,
    "type": "장문 제목",
    "source": "2026년 6월 41번",
    "rationale": "Oil Under Threat: Innovation Reshapes the Energy Landscape"
  },
  {
    "num": 12,
    "answer": 5,
    "points": 2,
    "type": "장문 어휘",
    "source": "2026년 6월 42번",
    "rationale": "⑤ (e) exclude → develop (석유 의존에서 벗어나 다른 산업을 개발하려 노력)"
  }
];

const MT_G2_MINI_02_QUESTIONS: OmrQuestion[] = [
  {
    "num": 1,
    "answer": 2,
    "points": 2,
    "type": "필자의 주장",
    "source": "2025년 10월 20번",
    "rationale": "의료 종사자는 환자를 존중하며 직업적인 경계를 유지해야 한다 (treat patients with respect and keep the relationship professional)"
  },
  {
    "num": 2,
    "answer": 1,
    "points": 2,
    "type": "글의 요지",
    "source": "2025년 3월 22번",
    "rationale": "약속에 대한 신뢰가 사회 체계를 형성하고 지탱한다 (depend for their origin and stability upon the credibility of commitments)"
  },
  {
    "num": 3,
    "answer": 2,
    "points": 3,
    "type": "글의 제목",
    "source": "2026년 3월 24번",
    "rationale": "When Space Enters the Sound's Route to the Ear (방/공간이 소리의 신호 경로 일부가 되어 소리를 바꿈)"
  },
  {
    "num": 4,
    "answer": 4,
    "points": 2,
    "type": "안내문 불일치",
    "source": "2024년 10월 27번",
    "rationale": "④ Return your wrist band to receive a souvenir (손목 밴드를 반납해야 기념품 수령)"
  },
  {
    "num": 5,
    "answer": 5,
    "points": 2,
    "type": "어법",
    "source": "2025년 10월 29번",
    "rationale": "⑤ give → giving (접속사 없이 절 뒤에 이어지는 분사구문 자리)"
  },
  {
    "num": 6,
    "answer": 3,
    "points": 2,
    "type": "문맥상 어휘",
    "source": "2026년 6월 30번",
    "rationale": "③ more → less (기술 초기 구매자들은 추가 성능보다 가격에 덜 민감함)"
  },
  {
    "num": 7,
    "answer": 5,
    "points": 3,
    "type": "빈칸 추론",
    "source": "2026년 3월 33번",
    "rationale": "fall within the range of application of moral standards (두 존재 모두 도덕적 기준의 적용 범위 안에 있어야 함)"
  },
  {
    "num": 8,
    "answer": 4,
    "points": 2,
    "type": "글의 순서",
    "source": "2026학년도 수능 36번",
    "rationale": "④ (C) 반복 과정의 시계 정의 → (A) 반복 주기 없는 시계 불가능/양초 사례 → (B) 더 긴 규모의 방사성 탄소 연대 측정"
  },
  {
    "num": 9,
    "answer": 1,
    "points": 2,
    "type": "요약문 완성",
    "source": "2026년 9월 40번",
    "rationale": "① (A) evident (분명한) · (B) conscious (의식하는)"
  },
  {
    "num": 10,
    "answer": 5,
    "points": 2,
    "type": "장문 순서",
    "source": "2025년 10월 43번",
    "rationale": "⑤ (D) 부상에도 Sam을 위해 도전 결심 → (C) 회복 후 3마일 코스 참가·Sam 응원 → (B) 힘겹게 완주 후 Sam이 물 건넴"
  },
  {
    "num": 11,
    "answer": 4,
    "points": 2,
    "type": "지칭 추론",
    "source": "2025년 10월 44번",
    "rationale": "④ (d) He = Sam (나머지 a·b·c·e는 모두 Jason)"
  },
  {
    "num": 12,
    "answer": 4,
    "points": 2,
    "type": "내용 불일치",
    "source": "2025년 10월 45번",
    "rationale": "④ 의사는 3마일 달리기는 괜찮을 것(would be fine)이라고 말함"
  }
];

const MT_G2_MINI_03_QUESTIONS: OmrQuestion[] = [
  {
    "num": 1,
    "answer": 4,
    "points": 2,
    "type": "글의 목적",
    "source": "2024년 10월 18번",
    "rationale": "인턴십 프로그램에 3명을 추가 고용하여 추가 예산 배분을 요청하려고 (request an additional budget allocation)"
  },
  {
    "num": 2,
    "answer": 4,
    "points": 3,
    "type": "함축 의미",
    "source": "2025년 10월 21번",
    "rationale": "④ 맛 민감도 차이(non-tasters vs. super-tasters)가 개인의 식습관과 행동 양상을 형성할 수 있음"
  },
  {
    "num": 3,
    "answer": 3,
    "points": 2,
    "type": "글의 주제",
    "source": "2025년 9월 23번",
    "rationale": "③ 방사선·우주 파편·유지 보수 비용 때문에 우주에 태양광 패널을 설치하는 것이 비현실적인 이유"
  },
  {
    "num": 4,
    "answer": 2,
    "points": 2,
    "type": "글의 제목",
    "source": "2026년 9월 24번",
    "rationale": "② Raising Media Awareness: Noticing Intended Manipulations (앱·알고리즘의 의도된 설계 알아차리기)"
  },
  {
    "num": 5,
    "answer": 3,
    "points": 2,
    "type": "안내문 불일치",
    "source": "2025년 3월 27번",
    "rationale": "③ Payment: $100 (Lunch provided) — 점심 식사가 제공됨"
  },
  {
    "num": 6,
    "answer": 2,
    "points": 2,
    "type": "어법",
    "source": "2025년 6월 29번",
    "rationale": "② has → have (복수 주어 The forms or objects에 수일치)"
  },
  {
    "num": 7,
    "answer": 4,
    "points": 2,
    "type": "빈칸 추론",
    "source": "2026학년도 수능 33번",
    "rationale": "④ have been consulted in the design process (설계 과정에서 의견을 들려주었을 때 새 건물 만족도 상승)"
  },
  {
    "num": 8,
    "answer": 1,
    "points": 2,
    "type": "빈칸 추론",
    "source": "2026년 6월 31번",
    "rationale": "① evolving uses (동일한 도시 기반 시설이 시대 변화에 따라 진화하는 용도를 지원함)"
  },
  {
    "num": 9,
    "answer": 4,
    "points": 2,
    "type": "무관한 문장",
    "source": "2025학년도 수능 35번",
    "rationale": "④ 합리적 가격의 숙박·현지 식당 성장 내용은 자동차가 스포츠 관광에 미친 영향과 무관"
  },
  {
    "num": 10,
    "answer": 1,
    "points": 2,
    "type": "요약문 완성",
    "source": "2026년 3월 40번",
    "rationale": "① (A) exploration (탐구) · (B) precede (앞서다)"
  },
  {
    "num": 11,
    "answer": 3,
    "points": 2,
    "type": "장문 제목",
    "source": "2025년 10월 41번",
    "rationale": "③ Harmony of Contrasts: What We Don't Know About Muscles (대립 요소들이 역설적 조화를 이루는 근육)"
  },
  {
    "num": 12,
    "answer": 5,
    "points": 3,
    "type": "장문 어휘",
    "source": "2025년 10월 42번",
    "rationale": "⑤ (e) exclude → need/require (대립 요소들은 서로 배제하는 것이 아니라 필요로 함)"
  }
];

const MT_G2_MINI_04_QUESTIONS: OmrQuestion[] = [
  {
    "num": 1,
    "answer": 3,
    "points": 2,
    "type": "필자의 주장",
    "source": "2025년 3월 20번",
    "rationale": "③ 팬은 선수에게 요구하는 만큼 자신의 의무도 고민해야 한다 (limited by a corresponding set of obligations)"
  },
  {
    "num": 2,
    "answer": 1,
    "points": 3,
    "type": "함축 의미",
    "source": "2026년 6월 21번",
    "rationale": "① evolution's clever limiting of how realistic your imagination is (상상이 현실을 완전히 대체하지 못하게 제한한 진화의 자제)"
  },
  {
    "num": 3,
    "answer": 1,
    "points": 2,
    "type": "글의 요지",
    "source": "2025년 9월 22번",
    "rationale": "① 기술은 인간을 대체하면서도 인력 수요를 늘린다 (substituting force + complementing force)"
  },
  {
    "num": 4,
    "answer": 4,
    "points": 2,
    "type": "도표 불일치",
    "source": "2025학년도 수능 25번",
    "rationale": "④ Editor 여성 비율은 2021년에 21%로 20% 이상이었음 (less than 20% in each of the three years는 불일치)"
  },
  {
    "num": 5,
    "answer": 3,
    "points": 2,
    "type": "내용 불일치",
    "source": "2026학년도 수능 26번",
    "rationale": "③ 1952년에 Borden Award를 받았고, 1년 뒤(a year later)에 Morrison Award를 수상함"
  },
  {
    "num": 6,
    "answer": 5,
    "points": 2,
    "type": "어법",
    "source": "2024년 10월 29번",
    "rationale": "⑤ given → been given (쥐들이 모르핀을 투여받은 수동 관계 → have been given)"
  },
  {
    "num": 7,
    "answer": 5,
    "points": 2,
    "type": "빈칸 추론",
    "source": "2026년 3월 32번",
    "rationale": "⑤ argued against the separation of art from life (Dewey는 미적 경험을 인간 삶의 조건에 기반하며 예술과 삶의 분리에 반대)"
  },
  {
    "num": 8,
    "answer": 4,
    "points": 3,
    "type": "글의 순서",
    "source": "2025년 10월 36번",
    "rationale": "④ (C)-(A)-(B) (물과 함께 들어오는 여분 염분 제거 설명 → 소금이 물을 흡수해 부피 증가·바다 생물 적용 → 반대로 바닷물 염도가 높을 때 탈수)"
  },
  {
    "num": 9,
    "answer": 2,
    "points": 3,
    "type": "문장 삽입",
    "source": "2026년 6월 39번",
    "rationale": "② 진정성 있는 전사적 헌신이 뒷받침되어야 성공하며, 그렇지 않으면(Otherwise) 단순한 겉치레(purpose-washing)가 됨"
  },
  {
    "num": 10,
    "answer": 3,
    "points": 2,
    "type": "장문 순서",
    "source": "2026년 9월 43번",
    "rationale": "③ (C)-(D)-(B) (남자가 연주 멈추고 번호·메모 제시 → Ridge가 문자 발송 후 가사 요청 받음 → 망설이다 가사 전송·청각장애 기타리스트임이 밝혀짐)"
  },
  {
    "num": 11,
    "answer": 3,
    "points": 2,
    "type": "지칭 추론",
    "source": "2026년 9월 44번",
    "rationale": "③ (c) he는 종이를 뒤집어 'I have a question.'이라고 쓴 기타 연주자(남자), 나머지는 모두 Ridge"
  },
  {
    "num": 12,
    "answer": 2,
    "points": 2,
    "type": "내용 불일치",
    "source": "2026년 9월 45번",
    "rationale": "② Ridge는 자신이 쓴 가사를 누구와도 공유한 적이 없었음 (had never shared anything he'd written with anyone)"
  }
];

const ANTIFREEZE_VOL1_QUESTIONS: OmrQuestion[] = [
  {
    "num": 1,
    "answer": 2,
    "points": 1,
    "type": "주장 추론",
    "source": "2026년 3월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 01",
    "section": "수업",
    "rationale": "개인적 일화로 청중과 유대감(bond)을 형성하는 것이 가장 효과적인 설득 방법"
  },
  {
    "num": 2,
    "answer": 5,
    "points": 1,
    "type": "요지 추론",
    "source": "2026년 3월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 01",
    "section": "수업",
    "rationale": "신경 가소성 덕분에 반복 노출(repeated exposure)과 변화 의지로 식성 변화 가능"
  },
  {
    "num": 3,
    "answer": 2,
    "points": 1,
    "type": "주장 추론",
    "source": "2025년 3월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 01",
    "section": "수업",
    "rationale": "몸짓은 말을 보완하되 지나치지 않게 균형(balance) 있게 사용해야 함"
  },
  {
    "num": 4,
    "answer": 1,
    "points": 1,
    "type": "요지 추론",
    "source": "2025년 3월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 01",
    "section": "숙제",
    "rationale": "과학은 지식 수집보다 현재 지식의 불확실성을 줄이는 과정(reducing uncertainties)"
  },
  {
    "num": 5,
    "answer": 2,
    "points": 1,
    "type": "주장 추론",
    "source": "2024년 3월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 01",
    "section": "숙제",
    "rationale": "현실의 어려움을 긍정적인 진술문(positive statements)으로 바꿔 쓰면 자신감 형성"
  },
  {
    "num": 6,
    "answer": 3,
    "points": 1,
    "type": "요지 추론",
    "source": "2024년 3월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 01",
    "section": "숙제",
    "rationale": "일상 개선 아이디어를 발전시키는 누구나 나이·경험과 무관하게 리더가 될 수 있음"
  },
  {
    "num": 7,
    "answer": 5,
    "points": 1,
    "type": "주장 추론",
    "source": "2023년 3월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 01",
    "section": "숙제",
    "rationale": "자신의 에너지 정점(energy peaks) 시간대를 파악해 가장 힘든 일을 배치하라"
  },
  {
    "num": 8,
    "answer": 1,
    "points": 1,
    "type": "요지 추론",
    "source": "2023년 3월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 01",
    "section": "숙제",
    "rationale": "숙련된 학습자는 획일적 방식이 아니라 상황에 맞는 유연한 전략을 선택함"
  },
  {
    "num": 9,
    "answer": 5,
    "points": 1,
    "type": "주장 추론",
    "source": "2022년 3월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 01",
    "section": "숙제",
    "rationale": "작은 일(침대 정리)을 제대로 해내야 큰일도 잘 해낼 수 있음"
  },
  {
    "num": 10,
    "answer": 2,
    "points": 1,
    "type": "주장 추론",
    "source": "2026년 6월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "수업",
    "rationale": "부모가 직접 코치로 나서서 자녀가 올바른 가치를 단계별로 배우도록 이끌어야 함"
  },
  {
    "num": 11,
    "answer": 1,
    "points": 1,
    "type": "요지 추론",
    "source": "2026년 6월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "수업",
    "rationale": "한 분야에만 좁히지 않고 폭넓은 경험(breadth of experience)이 창의성의 열쇠"
  },
  {
    "num": 12,
    "answer": 5,
    "points": 1,
    "type": "주장 추론",
    "source": "2025년 6월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "수업",
    "rationale": "습관 형성은 순전한 편리성(convenience)의 영향을 크게 받으므로 편리성에 주목해야 함"
  },
  {
    "num": 13,
    "answer": 1,
    "points": 1,
    "type": "요지 추론",
    "source": "2022년 3월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "숙제",
    "rationale": "수면은 단순 휴식이 아니라 건강 유지·학습·최상의 기능 발휘를 돕는 필수 활동"
  },
  {
    "num": 14,
    "answer": 1,
    "points": 1,
    "type": "요지 추론",
    "source": "2025년 6월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "숙제",
    "rationale": "침묵 서약처럼 말하는 양을 줄일수록(the less you say) 상대의 말을 더 잘 듣게 됨"
  },
  {
    "num": 15,
    "answer": 1,
    "points": 1,
    "type": "주장 추론",
    "source": "2024년 6월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "숙제",
    "rationale": "주변 공간을 정돈하면 긍정적 분위기와 마음의 평화·삶의 변화가 뒤따름"
  },
  {
    "num": 16,
    "answer": 1,
    "points": 1,
    "type": "요지 추론",
    "source": "2024년 6월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "숙제",
    "rationale": "거창한 행동이 아니라 인사·함께 앉기 같은 사소한 관심이 타인에게 큰 힘이 됨"
  },
  {
    "num": 17,
    "answer": 5,
    "points": 1,
    "type": "주장 추론",
    "source": "2023년 6월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "숙제",
    "rationale": "일정표를 둘로 나누면 산만해지므로 업무와 개인 일정을 한 곳에 통합 정리하라"
  },
  {
    "num": 18,
    "answer": 3,
    "points": 1,
    "type": "요지 추론",
    "source": "2023년 6월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "숙제",
    "rationale": "컴퓨터화 이후 기업 업무(예약·계산 등)가 소비자에게 전가되어 소비자 일이 늘었음"
  },
  {
    "num": 19,
    "answer": 5,
    "points": 1,
    "type": "주장 추론",
    "source": "2022년 6월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "숙제",
    "rationale": "생산적 회의를 위해 논의할 안건 목록을 미리 작성해 참석자에게 공유해야 함"
  },
  {
    "num": 20,
    "answer": 1,
    "points": 1,
    "type": "요지 추론",
    "source": "2022년 6월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 02",
    "section": "숙제",
    "rationale": "감정은 때로 부정확해 사실이 아닌 방향으로 상황을 오해하게 만들 수 있음"
  },
  {
    "num": 21,
    "answer": 2,
    "points": 1,
    "type": "주장 추론",
    "source": "2026년 9월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 03",
    "section": "수업",
    "rationale": "학습 게임의 목표는 오락(entertainment)이 아니라 참여와 상호작용을 통한 학습 성과"
  },
  {
    "num": 22,
    "answer": 3,
    "points": 1,
    "type": "요지 추론",
    "source": "2026년 9월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 03",
    "section": "수업",
    "rationale": "단순 시각화보다 원하는 바에 부합하는 신념 체계(belief system)로 업그레이드해야 함"
  },
  {
    "num": 23,
    "answer": 2,
    "points": 1,
    "type": "주장 추론",
    "source": "2025년 9월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 03",
    "section": "수업",
    "rationale": "수업 첫 몇 분이 분위기를 결정하므로 효과적 시작을 위한 시작 루틴을 마련해야 함"
  },
  {
    "num": 24,
    "answer": 3,
    "points": 1,
    "type": "요지 추론",
    "source": "2025년 9월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 03",
    "section": "숙제",
    "rationale": "원예 활동은 근력·유연성 등 신체 건강뿐 아니라 스트레스 완화 등 정신 건강에도 유익"
  },
  {
    "num": 25,
    "answer": 2,
    "points": 1,
    "type": "주장 추론",
    "source": "2024년 9월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 03",
    "section": "숙제",
    "rationale": "자녀의 영재성을 과도하게 자랑하면 아이에게 부담과 왜곡된 자아상을 줄 수 있음"
  },
  {
    "num": 26,
    "answer": 3,
    "points": 1,
    "type": "요지 추론",
    "source": "2024년 9월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 03",
    "section": "숙제",
    "rationale": "진화론적 관점에서 감정은 인류가 환경 위협 속에서 적응·생존하도록 도와 존재함"
  },
  {
    "num": 27,
    "answer": 2,
    "points": 1,
    "type": "주장 추론",
    "source": "2023년 9월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 03",
    "section": "숙제",
    "rationale": "아이는 말이 아니라 어른의 행동을 보고 배우므로 일상 행동으로 모범을 보여야 함"
  },
  {
    "num": 28,
    "answer": 4,
    "points": 1,
    "type": "요지 추론",
    "source": "2023년 9월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 03",
    "section": "숙제",
    "rationale": "반복 거래가 많은 현대에는 양측에 유리한 윈윈(win-win) 협상으로 관계를 지켜야 함"
  },
  {
    "num": 29,
    "answer": 4,
    "points": 1,
    "type": "주장 추론",
    "source": "2022년 9월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 03",
    "section": "숙제",
    "rationale": "청자는 다시 듣기가 불가능하므로 글쓰기보다 말할 때 더 많은 단어로 충분히 설명해야 함"
  },
  {
    "num": 30,
    "answer": 5,
    "points": 1,
    "type": "주장 추론",
    "source": "2026년 10월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "수업",
    "rationale": "세계인의 연결과 공통 과제를 고려해 기존 정체성 위에 세계 시민 정체성을 덧입혀야 함"
  },
  {
    "num": 31,
    "answer": 5,
    "points": 1,
    "type": "요지 추론",
    "source": "2026년 10월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "수업",
    "rationale": "주(week)·근무시간·은퇴연령 등 시간 인식과 활용은 자연이 아닌 문화·사회적 산물"
  },
  {
    "num": 32,
    "answer": 1,
    "points": 1,
    "type": "주장 추론",
    "source": "2025년 10월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "수업",
    "rationale": "장기적 인간관계를 유지하려면 안부·가치 공유 등 소통을 이어 가려는 의식적 노력이 필요"
  },
  {
    "num": 33,
    "answer": 1,
    "points": 1,
    "type": "요지 추론",
    "source": "2022년 9월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "숙제",
    "rationale": "과도한 교실 벽 장식은 시각적 과자극으로 아이들의 집중력과 학업 성취를 떨어뜨림"
  },
  {
    "num": 34,
    "answer": 4,
    "points": 1,
    "type": "요지 추론",
    "source": "2025년 10월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "숙제",
    "rationale": "해양 변화 대책을 논의하려면 먼저 해양이 어떻게 작동하는지 맥락을 이해해야 함"
  },
  {
    "num": 35,
    "answer": 2,
    "points": 1,
    "type": "주장 추론",
    "source": "2024년 10월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "숙제",
    "rationale": "운동 시간이 부족하므로 집안일 도중 스쿼트 등 짧은 운동을 병행할 기회로 삼으라"
  },
  {
    "num": 36,
    "answer": 5,
    "points": 1,
    "type": "요지 추론",
    "source": "2024년 10월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "숙제",
    "rationale": "목격자 식별 실험처럼 무의식적 첫 반응이 논리적·신중한 분석보다 정확할 수 있음"
  },
  {
    "num": 37,
    "answer": 4,
    "points": 1,
    "type": "주장 추론",
    "source": "2023년 11월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "숙제",
    "rationale": "졸업 후에는 성장이 자발적 영역이 되므로 스스로 시간과 에너지를 투자해 배워야 함"
  },
  {
    "num": 38,
    "answer": 5,
    "points": 1,
    "type": "요지 추론",
    "source": "2023년 11월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "숙제",
    "rationale": "소설에 조사 내용을 다 넣으면 지루해지므로 인간의 경험을 드러내는 세부 사항만 담아야 함"
  },
  {
    "num": 39,
    "answer": 5,
    "points": 1,
    "type": "주장 추론",
    "source": "2022년 11월 고1 학평 20번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "숙제",
    "rationale": "상업용 블로그도 홍보만 하지 말고 독자가 흥미 있어 할 무료 정보를 제공해야 성공함"
  },
  {
    "num": 40,
    "answer": 1,
    "points": 1,
    "type": "요지 추론",
    "source": "2022년 11월 고1 학평 22번",
    "unit": "UNIT 01",
    "day": "DAY 04",
    "section": "숙제",
    "rationale": "지나치게 비관적·공포스러운 뉴스는 통제감을 뺏어 사람들이 문제 대처를 포기하게 만듦"
  },
  {
    "num": 41,
    "answer": 3,
    "points": 1,
    "type": "주제 추론",
    "source": "2026년 3월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 05",
    "section": "수업",
    "rationale": "또래 동조 경향은 14세 정점 이후 16~17세에 감소 — 연령에 따른 동조 경향 변화"
  },
  {
    "num": 42,
    "answer": 5,
    "points": 1,
    "type": "제목 추론",
    "source": "2026년 3월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 05",
    "section": "수업",
    "rationale": "즐거운 습관(오디오북)과 힘든 습관(운동)을 결합하는 유혹 묶기(temptation bundling)"
  },
  {
    "num": 43,
    "answer": 5,
    "points": 1,
    "type": "주제 추론",
    "source": "2025년 3월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 05",
    "section": "수업",
    "rationale": "관계성·연결감(connected relationships)이 충족될 때 동기 부여와 지속력이 강화됨"
  },
  {
    "num": 44,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2025년 3월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 05",
    "section": "숙제",
    "rationale": "소리 내어 읽기(reading aloud)는 뇌 활동·집중력과 발표 능력을 동시에 향상시킴"
  },
  {
    "num": 45,
    "answer": 1,
    "points": 1,
    "type": "주제 추론",
    "source": "2024년 3월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 05",
    "section": "숙제",
    "rationale": "윤작(crop rotation)은 각 작물이 토양을 비옥하게 해 지속 가능한 토양 건강을 유지함"
  },
  {
    "num": 46,
    "answer": 5,
    "points": 1,
    "type": "제목 추론",
    "source": "2024년 3월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 05",
    "section": "숙제",
    "rationale": "그림을 과하게 덧칠(overwork)하지 말고 한 발 물러서서 끝낼 적절한 시점을 찾으라"
  },
  {
    "num": 47,
    "answer": 1,
    "points": 1,
    "type": "주제 추론",
    "source": "2023년 3월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 05",
    "section": "숙제",
    "rationale": "임금·여가 증가와 철도·항공 교통 발달이 관광 산업 확장을 이끌어 낸 요인들"
  },
  {
    "num": 48,
    "answer": 2,
    "points": 1,
    "type": "제목 추론",
    "source": "2023년 3월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 05",
    "section": "숙제",
    "rationale": "보상이 좋은 성공적 경력이 오히려 빠져나오기 힘든 안락한 틀(comfortable rut)이 되는 함정"
  },
  {
    "num": 49,
    "answer": 4,
    "points": 1,
    "type": "주제 추론",
    "source": "2022년 3월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 05",
    "section": "숙제",
    "rationale": "농사부터 주택 냉난방 설계까지 기후에 대한 지식이 인간 생활 전반에 광범위하게 영향"
  },
  {
    "num": 50,
    "answer": 3,
    "points": 1,
    "type": "주제 추론",
    "source": "2026년 6월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "수업",
    "rationale": "파괴적인 수치심(shame)과 달리 죄책감(guilt)은 사과·행동 개선을 이끄는 건설적 동기"
  },
  {
    "num": 51,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2026년 6월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "수업",
    "rationale": "SNS 스크롤로 급상승한 도파민이 항상성 때문에 기준선 아래로 급락하는 도파민 시소 현상"
  },
  {
    "num": 52,
    "answer": 5,
    "points": 1,
    "type": "주제 추론",
    "source": "2025년 6월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "수업",
    "rationale": "과학적 이해만으로는 문제를 해결할 수 없으며 실제 행동(act on)이 뒤따라야 함"
  },
  {
    "num": 53,
    "answer": 2,
    "points": 1,
    "type": "제목 추론",
    "source": "2022년 3월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "숙제",
    "rationale": "감정을 세밀한 어휘로 이름 붙이는 능력(emotional granularity)이 감정 조절과 안녕에 유익"
  },
  {
    "num": 54,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2025년 6월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "숙제",
    "rationale": "사람마다 뇌·경험이 달라 객관적 현실이 아닌 각자의 해석대로 세상을 다르게 봄"
  },
  {
    "num": 55,
    "answer": 5,
    "points": 1,
    "type": "주제 추론",
    "source": "2024년 6월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "숙제",
    "rationale": "쉬운 길 대신 역경(hardship)에 맞서 싸울 때 비로소 진정한 힘과 기량이 길러짐"
  },
  {
    "num": 56,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2024년 6월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "숙제",
    "rationale": "행동은 스스로 믿는 정체성(who you think you are)의 반영이며 정체성이 행동을 이끔"
  },
  {
    "num": 57,
    "answer": 2,
    "points": 1,
    "type": "주제 추론",
    "source": "2023년 6월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "숙제",
    "rationale": "대다수 사람들이 자신이 평균 이상이라고 믿는 보편적 착각(Lake Wobegon effect)"
  },
  {
    "num": 58,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2023년 6월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "숙제",
    "rationale": "부유한 국가도 빠른 삶의 속도로 인한 시간 압박·빈곤(time-poor) 스트레스를 겪음"
  },
  {
    "num": 59,
    "answer": 2,
    "points": 1,
    "type": "주제 추론",
    "source": "2022년 6월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "숙제",
    "rationale": "아이들은 간식 세기·비교 등 일상 활동과 경험을 통해 수량과 수학 개념을 형성함"
  },
  {
    "num": 60,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2022년 6월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 06",
    "section": "숙제",
    "rationale": "스마트폰·은행·항공·공장 등 현대 문명 모든 영역에 알고리즘이 스며든 알고리즘 시대"
  },
  {
    "num": 61,
    "answer": 2,
    "points": 1,
    "type": "주제 추론",
    "source": "2026년 9월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 07",
    "section": "수업",
    "rationale": "환경 재앙 속에서 인류 생존과 진화 가능성을 지키는 인간 마음의 다양성(variation)"
  },
  {
    "num": 62,
    "answer": 4,
    "points": 1,
    "type": "제목 추론",
    "source": "2026년 9월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 07",
    "section": "수업",
    "rationale": "계획은 세우되 그대로 되지 않아도 괜찮다(연필로 쓰기)는 불확실성 수용 태도"
  },
  {
    "num": 63,
    "answer": 2,
    "points": 1,
    "type": "주제 추론",
    "source": "2025년 9월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 07",
    "section": "수업",
    "rationale": "망원경·센서 등 인간의 감각 능력을 증폭하고 인식 범위를 넓혀 주는 도구들"
  },
  {
    "num": 64,
    "answer": 2,
    "points": 1,
    "type": "제목 추론",
    "source": "2025년 9월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 07",
    "section": "숙제",
    "rationale": "동물 실험과 의학 발전의 상관관계는 법적 의무 때문이지 인과 근거가 아니라는 반론"
  },
  {
    "num": 65,
    "answer": 4,
    "points": 1,
    "type": "주제 추론",
    "source": "2024년 9월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 07",
    "section": "숙제",
    "rationale": "장애인·비원어민·저숙련자 등 노동시장 약자의 직무 접근성과 역량을 높이는 AI의 지원 효과"
  },
  {
    "num": 66,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2024년 9월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 07",
    "section": "숙제",
    "rationale": "고래 한 마리가 막대한 탄소를 격리하므로 고래 개체 수 복원이 기후 위기 해결책"
  },
  {
    "num": 67,
    "answer": 2,
    "points": 1,
    "type": "주제 추론",
    "source": "2023년 9월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 07",
    "section": "숙제",
    "rationale": "문화적 다양성은 생산성·서비스 다양화라는 장점과 분열·갈등이라는 단점의 양면성을 지님"
  },
  {
    "num": 68,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2023년 9월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 07",
    "section": "숙제",
    "rationale": "괴베클리 테페 사례처럼 인간이 지은 건축물이 역으로 인간의 삶의 방식(농경 정착)을 바꿈"
  },
  {
    "num": 69,
    "answer": 2,
    "points": 1,
    "type": "주제 추론",
    "source": "2022년 9월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 07",
    "section": "숙제",
    "rationale": "소속감(belonging)은 자원 공유·위협 방어·번식 등 인류 진화와 생존에 유리하게 작용함"
  },
  {
    "num": 70,
    "answer": 5,
    "points": 1,
    "type": "주제 추론",
    "source": "2026년 10월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "수업",
    "rationale": "내부 고발자 보호는 고발자 개인의 행동과 공공의 이익(public good)을 모두 지키는 데 필수"
  },
  {
    "num": 71,
    "answer": 4,
    "points": 1,
    "type": "제목 추론",
    "source": "2026년 10월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "수업",
    "rationale": "미래에 대한 긍정적 환상은 성급한 성취감을 주어 실제 행동과 노력을 가로막는 장벽이 됨"
  },
  {
    "num": 72,
    "answer": 1,
    "points": 1,
    "type": "주제 추론",
    "source": "2025년 10월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "수업",
    "rationale": "로마의 초기 비차별적 개방성과 다문화 수용이 로마 성장과 번영의 토대가 됨"
  },
  {
    "num": 73,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2022년 9월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "숙제",
    "rationale": "안전지대만 고집하지 않고 용기 있게 미지의 길을 선택할 때 더 큰 기회와 성공이 따름"
  },
  {
    "num": 74,
    "answer": 1,
    "points": 1,
    "type": "제목 추론",
    "source": "2025년 10월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "숙제",
    "rationale": "설계된 것은 아니지만 물리 법칙과 상수의 우연한 정밀함이 생명 진화를 가능케 함"
  },
  {
    "num": 75,
    "answer": 5,
    "points": 1,
    "type": "주제 추론",
    "source": "2024년 10월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "숙제",
    "rationale": "신뢰할 수 있는 정량 데이터를 얻으려면 추상적 질문 대신 구체적 응답을 유도하는 질문이 중요"
  },
  {
    "num": 76,
    "answer": 3,
    "points": 1,
    "type": "제목 추론",
    "source": "2024년 10월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "숙제",
    "rationale": "특이점 이후 AI와 인간 의식은 상호작용하며 함께 공진화(co-evolution)하는 파트너 관계"
  },
  {
    "num": 77,
    "answer": 4,
    "points": 1,
    "type": "주제 추론",
    "source": "2023년 11월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "숙제",
    "rationale": "구강 건강이 나쁘면 미생물이 혈류로 퍼져 전신 질환을 유발하므로 구강 건강의 중요성이 큼"
  },
  {
    "num": 78,
    "answer": 2,
    "points": 1,
    "type": "제목 추론",
    "source": "2023년 11월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "숙제",
    "rationale": "지루함(boredom)은 변화 없는 자극 반응을 낮춰 새로운 변화(위협)를 더 잘 포착하는 신경 기제"
  },
  {
    "num": 79,
    "answer": 5,
    "points": 1,
    "type": "주제 추론",
    "source": "2022년 11월 고1 학평 23번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "숙제",
    "rationale": "빙하 해빙과 해수면 상승이 지구 적도 부근을 부풀려 자전을 늦추고 하루 길이를 바꿈"
  },
  {
    "num": 80,
    "answer": 4,
    "points": 1,
    "type": "제목 추론",
    "source": "2022년 11월 고1 학평 24번",
    "unit": "UNIT 02",
    "day": "DAY 08",
    "section": "숙제",
    "rationale": "자신이 옳다고 단정하면 타인의 관점과 새로운 기회·창의적 가능성을 닫아 버리게 됨"
  }
];

export const OMR_EXAM_SETS: OmrExamSet[] = [
  {
    key: "mt-g2-mini-01",
    shortTitle: "마더텅 고2 미니모고 1회",
    title: "[심학2] 마더텅 고2 미니모고 1회차",
    subtitle: "2027 마더텅 20분 미니모의고사 고2 영어 · 12문항 (28점 만점)",
    targetClasses: ["심학2"],
    defaultClass: "심학2",
    supportsDayFilter: false,
    questions: MT_G2_MINI_01_QUESTIONS,
  },
  {
    key: "mt-g2-mini-02",
    shortTitle: "마더텅 고2 미니모고 2회",
    title: "[심학2] 마더텅 고2 미니모고 2회차",
    subtitle: "2027 마더텅 20분 미니모의고사 고2 영어 · 12문항 (26점 만점 · 12/23 과제)",
    targetClasses: ["심학2"],
    defaultClass: "심학2",
    supportsDayFilter: false,
    questions: MT_G2_MINI_02_QUESTIONS,
  },
  {
    key: "mt-g2-mini-03",
    shortTitle: "마더텅 고2 미니모고 3회",
    title: "[심학2] 마더텅 고2 미니모고 3회차",
    subtitle: "2027 마더텅 20분 미니모의고사 고2 영어 · 12문항 (26점 만점 · 12/28 과제)",
    targetClasses: ["심학2"],
    defaultClass: "심학2",
    supportsDayFilter: false,
    questions: MT_G2_MINI_03_QUESTIONS,
  },
  {
    key: "mt-g2-mini-04",
    shortTitle: "마더텅 고2 미니모고 4회",
    title: "[심학2] 마더텅 고2 미니모고 4회차",
    subtitle: "2027 마더텅 20분 미니모의고사 고2 영어 · 12문항 (27점 만점 · 12/30 과제)",
    targetClasses: ["심학2"],
    defaultClass: "심학2",
    supportsDayFilter: false,
    questions: MT_G2_MINI_04_QUESTIONS,
  },
  {
    key: "antifreeze-vol1",
    shortTitle: "ANTIFREEZE! VOL. 1",
    title: "[심학1·교하1] ANTIFREEZE! VOL. 1",
    subtitle: "고1 학평 기출 독해 80문항 · DAY 01~08 범위 선택 지원",
    targetClasses: ["심학1", "교하1"],
    defaultClass: "심학1",
    supportsDayFilter: true,
    dayOptions: ["DAY 01", "DAY 02", "DAY 03", "DAY 04", "DAY 05", "DAY 06", "DAY 07", "DAY 08"],
    questions: ANTIFREEZE_VOL1_QUESTIONS,
  },
  {
    key: "simhak2-w2-weekly",
    shortTitle: "심학2 2주차 주간테스트",
    title: "[심학2] 윈터 2주차 주간테스트 (10문항)",
    subtitle: "어법끝 UNIT 01 (Pt 01–04) · 마더텅 2회차 내신 변형 · 100점 만점",
    targetClasses: ["심학2"],
    defaultClass: "심학2",
    supportsDayFilter: false,
    questions: [
      { num: 1, answer: 3, points: 10, type: "어법 선택", source: "어법끝 UNIT 01 Pt 01–03", rationale: "(A) 주어 The rapid growth(단수) → has / (B) 선행사 study guides(복수) → explain / (C) 장소 부사구 도치 복수 주어 → stand" },
      { num: 2, answer: 4, points: 10, type: "밑줄 어법", source: "어법끝 UNIT 01 Pt 03–04", rationale: "④ nearly half of the time(불가산 단수) → are를 is로 수정" },
      { num: 3, answer: 2, points: 10, type: "옳은 문장 묶음", source: "어법끝 UNIT 01 종합", rationale: "(a), (c), (e)가 옳음. (b) were taken / (d) have been" },
      { num: 4, answer: 5, points: 10, type: "어색한 문장", source: "어법끝 UNIT 01 Pt 04", rationale: "⑤ Each of + 복수명사 주어는 단수 취급 → requires" },
      { num: 5, answer: 1, points: 10, type: "도치·부분표현", source: "어법끝 UNIT 01 Pt 03–04", rationale: "(A) Not only 부정어 도치 + 복수 주어 → do / (B) 80% of the effort(단수) → turns" },
      { num: 6, answer: 2, points: 10, type: "문맥 어휘", source: "마더텅 2회차 02번 변형", rationale: "predictable(예측 가능한) - credible(신뢰할 수 있는) - sustain(유지하다)" },
      { num: 7, answer: 4, points: 10, type: "내용 불일치", source: "마더텅 2회차 02번 변형", rationale: "④ 중앙은행 등 다른 주체들의 화폐 가치 유지 약속이 전제되어야 수락함" },
      { num: 8, answer: 3, points: 10, type: "부적절 어휘", source: "마더텅 2회차 06번 변형", rationale: "③ 초기 구매자는 성능 중시·가격에 덜 민감 → more를 less로 수정" },
      { num: 9, answer: 1, points: 10, type: "요약문 완성", source: "마더텅 2회차 06번 변형", rationale: "대체재 부족·성능 중시·높은 가격을 품질(quality) 신호로 인식 → 낮은(low) 가격 탄력성" },
      { num: 10, answer: 5, points: 10, type: "빈칸 추론", source: "고2 내신 실전 변형", rationale: "인출 시의 어려움은 실패가 아니라 장기 학습을 만드는 핵심 과정" },
    ],
  },
  {
    key: "simhak2-w3-weekly",
    shortTitle: "심학2 3주차 주간테스트",
    title: "[심학2] 윈터 3주차 주간테스트 (10문항)",
    subtitle: "어법끝 UNIT 02–03 · 마더텅 3–4회차 혼합 변형 · 100점 만점",
    targetClasses: ["심학2"],
    defaultClass: "심학2",
    supportsDayFilter: false,
    questions: [
      { num: 1, answer: 3, points: 10, type: "어법 선택", source: "어법끝 UNIT 02–03", rationale: "(A) 복수명사 temperatures → those / (B) in 2013 과거 → left / (C) 시간 부사절 when → rise" },
      { num: 2, answer: 4, points: 10, type: "밑줄 어법", source: "어법끝 UNIT 02–03", rationale: "④ Once 조건·시간 부사절에서는 현재시제가 미래 대신 → will finish를 finishes로 수정" },
      { num: 3, answer: 2, points: 10, type: "옳은 문장 묶음", source: "어법끝 UNIT 02–03 종합", rationale: "(a), (c), (e)가 옳음. (b) three years ago → discovered / (d) as soon as → arrives" },
      { num: 4, answer: 5, points: 10, type: "어색한 문장", source: "어법끝 UNIT 03 Pt 07", rationale: "⑤ about a decade ago(명백한 과거 부사구)는 현재완료 불가 → exploded" },
      { num: 5, answer: 1, points: 10, type: "명사절 vs 부사절", source: "어법끝 UNIT 03 Pt 08", rationale: "(A) not sure if 명사절 → will yield / (B) as long as 조건 부사절 → stays" },
      { num: 6, answer: 2, points: 10, type: "문맥 어휘", source: "마더텅 3회차 02번 변형", rationale: "less(덜 쓰게 느껴짐) - avoid(약간 쓴 채소를 피함) - balanced(균형 잡힌 식단)" },
      { num: 7, answer: 4, points: 10, type: "세부 추론", source: "마더텅 3회차 02번 변형", rationale: "④ 입안의 화학 작용이 덜 화려해도 장기적 습관(운명)에 영향을 미치므로 rarely affect는 정반대" },
      { num: 8, answer: 3, points: 10, type: "부적절 어휘", source: "마더텅 4회차 07번 변형", rationale: "③ Dewey는 예술과 삶의 분리(separation/detachment)에 반대했으므로 fusion(융합)이 부적절" },
      { num: 9, answer: 1, points: 10, type: "요약문 완성", source: "마더텅 4회차 07번 변형", rationale: "예술을 일상에서 분리(isolating)하지 않고 평범한(mundane) 인간 삶에 기반을 둠" },
      { num: 10, answer: 5, points: 10, type: "빈칸 추론", source: "마더텅 4회차 09번 변형", rationale: "원문 authentic, company-wide commitment의 패러프레이징: genuine dedication shared throughout the entire organization" },
    ],
  },
  {
    key: "simhak1-w3-weekly",
    shortTitle: "심학1 3주차 주간테스트",
    title: "[심학1] 윈터 3주차 주간테스트 (10문항)",
    subtitle: "어법끝 UNIT 02–03 · ANTIFREEZE! DAY 04 내신 변형 · 100점 만점",
    targetClasses: ["심학1", "교하1"],
    defaultClass: "심학1",
    supportsDayFilter: false,
    questions: [
      { num: 1, answer: 4, points: 10, type: "어법 선택", source: "어법끝 UNIT 02–03", rationale: "(A) 복수명사 habits → those / (B) In 1969 과거 → landed / (C) 시간·조건 부사절 once → begins" },
      { num: 2, answer: 2, points: 10, type: "밑줄 어법", source: "어법끝 UNIT 02–03", rationale: "② 불가산명사 information 앞에는 few가 아니라 little을 써야 함" },
      { num: 3, answer: 3, points: 10, type: "옳은 문장 묶음", source: "어법끝 UNIT 02–03 종합", rationale: "(a), (c), (e)가 옳음. (b) ten years ago → closed / (d) as soon as → arrives" },
      { num: 4, answer: 5, points: 10, type: "어색한 문장", source: "어법끝 UNIT 03 Pt 07", rationale: "⑤ in 2014(명백한 과거 연도)는 현재완료 불가 → published" },
      { num: 5, answer: 1, points: 10, type: "명사절 vs 부사절", source: "어법끝 UNIT 03 Pt 08", rationale: "(A) not sure if 명사절 → will play / (B) until 시간 부사절 → recovers" },
      { num: 6, answer: 2, points: 10, type: "문맥 어휘", source: "ANTIFREEZE! DAY 04 30번 변형", rationale: "skeptical(회의적인) - layer(덧입히다) - replaces(대체하다)" },
      { num: 7, answer: 4, points: 10, type: "세부 추론", source: "ANTIFREEZE! DAY 04 30번 변형", rationale: "④ 세계 시민 정체성은 기존 가족·지역 의무를 포기(abandoning)하는 것이 아니라 그 위에 덧입히는 것" },
      { num: 8, answer: 3, points: 10, type: "부적절 어휘", source: "ANTIFREEZE! DAY 04 31번 변형", rationale: "③ 일주일은 문화마다 다른 사회적 발명품(social invention)이므로 biological(생물학적)은 정반대" },
      { num: 9, answer: 1, points: 10, type: "요약문 완성", source: "ANTIFREEZE! DAY 04 31번 변형", rationale: "자연에 의해 결정(determined)되지 않고 문화 규범을 통해 구성(constructed)된 산물" },
      { num: 10, answer: 5, points: 10, type: "빈칸 추론", source: "ANTIFREEZE! DAY 04 32번 변형", rationale: "원문 make a conscious effort to stay in touch 패러프레이징: take deliberate steps to maintain ongoing communication" },
    ],
  },
  {
    key: "simhak1-w2-weekly",
    shortTitle: "심학1 2주차 주간테스트",
    title: "[심학1] 윈터 2주차 주간테스트 (10문항)",
    subtitle: "어법끝 UNIT 01 (Pt 01–04) · ANTIFREEZE! DAY 02 내신 변형 · 100점 만점",
    targetClasses: ["심학1", "교하1"],
    defaultClass: "심학1",
    supportsDayFilter: false,
    questions: [
      { num: 1, answer: 3, points: 10, type: "어법 선택", source: "어법끝 UNIT 01 Pt 01–03", rationale: "(A) 주어 The sudden rise(단수) → has / (B) 선행사 teachers(복수) → explain / (C) 장소 부사구 도치 복수 주어 → sit" },
      { num: 2, answer: 4, points: 10, type: "밑줄 어법", source: "어법끝 UNIT 01 Pt 03–04", rationale: "④ nearly half of the water(불가산 단수) → are를 is로 수정" },
      { num: 3, answer: 2, points: 10, type: "옳은 문장 묶음", source: "어법끝 UNIT 01 종합", rationale: "(a), (c), (e)가 옳음. (b) were written / (d) have been" },
      { num: 4, answer: 5, points: 10, type: "어색한 문장", source: "어법끝 UNIT 01 Pt 04", rationale: "⑤ Each of + 복수명사 주어는 단수 취급 → requires" },
      { num: 5, answer: 1, points: 10, type: "부분표현·동명사", source: "어법끝 UNIT 01 Pt 04", rationale: "(A) 70% of the information(불가산 단수) → is / (B) 동명사 주어 reviewing ~ → helps" },
      { num: 6, answer: 2, points: 10, type: "문맥 어휘", source: "ANTIFREEZE! DAY 02 10번 변형", rationale: "important(중요한) - encouragement(격려) - guided(이끌리는)" },
      { num: 7, answer: 4, points: 10, type: "내용 불일치", source: "ANTIFREEZE! DAY 02 10번 변형", rationale: "④ 부모가 지도하지 않으면 미디어·또래 등 외부 가치관에 이끌림" },
      { num: 8, answer: 3, points: 10, type: "부적절 어휘", source: "ANTIFREEZE! DAY 02 11번 변형", rationale: "③ 경험의 폭(breadth)이 창의성의 열쇠 → narrowness를 breadth로 수정" },
      { num: 9, answer: 1, points: 10, type: "요약문 완성", source: "ANTIFREEZE! DAY 02 11번 변형", rationale: "폭넓은(broad) 경험이 필수이며 좁은 주제는 상상력을 제한(restricts)함" },
      { num: 10, answer: 5, points: 10, type: "빈칸 추론", source: "ANTIFREEZE! DAY 02 12번 변형", rationale: "습관으로 만들고 싶은 행동의 편리성(how convenient an activity is ~)에 주목해야 함" },
    ],
  },
  {
    key: "gyoha1-w2-weekly",
    shortTitle: "교하1 2주차 주간테스트",
    title: "[교하1] 윈터 2주차 주간테스트 (10문항)",
    subtitle: "어법끝 UNIT 01 (Pt 01–04) · ANTIFREEZE! DAY 01–02 혼합 · 100점 만점",
    targetClasses: ["교하1", "심학1"],
    defaultClass: "교하1",
    supportsDayFilter: false,
    questions: [
      { num: 1, answer: 3, points: 10, type: "어법 선택", source: "어법끝 UNIT 01 Pt 01–03", rationale: "(A) 주어 The sudden rise(단수) → has / (B) 선행사 teachers(복수) → explain / (C) 장소 부사구 도치 복수 주어 → sit" },
      { num: 2, answer: 4, points: 10, type: "밑줄 어법", source: "어법끝 UNIT 01 Pt 03–04", rationale: "④ nearly half of the water(불가산 단수) → are를 is로 수정" },
      { num: 3, answer: 2, points: 10, type: "옳은 문장 묶음", source: "어법끝 UNIT 01 종합", rationale: "(a), (c), (e)가 옳음. (b) were written / (d) have been" },
      { num: 4, answer: 5, points: 10, type: "어색한 문장", source: "어법끝 UNIT 01 Pt 04", rationale: "⑤ Each of + 복수명사 주어는 단수 취급 → requires" },
      { num: 5, answer: 1, points: 10, type: "부분표현·동명사", source: "어법끝 UNIT 01 Pt 04", rationale: "(A) 70% of the information(불가산 단수) → is / (B) 동명사 주어 reviewing ~ → helps" },
      { num: 6, answer: 2, points: 10, type: "문맥 어휘", source: "ANTIFREEZE! DAY 01 01번 변형", rationale: "personal(개인적인) - persuade(설득하다) - identify(공감하다)" },
      { num: 7, answer: 4, points: 10, type: "내용 불일치", source: "ANTIFREEZE! DAY 01 01번 변형", rationale: "④ 청중은 논리적 주장 자체보다 화자(you)와 먼저 유대감을 형성함" },
      { num: 8, answer: 3, points: 10, type: "부적절 어휘", source: "ANTIFREEZE! DAY 01 02번 변형", rationale: "③ 나이가 들어도 식습관에 유연성(flexibility)이 있음 → rigidity를 flexibility로 수정" },
      { num: 9, answer: 1, points: 10, type: "요약문 완성", source: "ANTIFREEZE! DAY 01 02번 변형", rationale: "뇌의 적응력(adaptability) 덕분에 반복된 노출(exposure)을 통해 미각 선호를 바꿀 수 있음" },
      { num: 10, answer: 5, points: 10, type: "빈칸 추론", source: "ANTIFREEZE! DAY 02 12번 변형", rationale: "습관으로 만들고 싶은 행동의 편리성(how convenient an activity is ~)에 주목해야 함" },
    ],
  },
];

export function getOmrExamSet(key?: string | null): OmrExamSet | undefined {
  if (!key) return undefined;
  return OMR_EXAM_SETS.find((s) => s.key === key);
}

export function getFilteredOmrQuestions(
  examSet: OmrExamSet,
  selectedDays?: string[]
): OmrQuestion[] {
  if (!examSet.supportsDayFilter || !selectedDays || selectedDays.length === 0) {
    return examSet.questions;
  }
  const daySet = new Set(selectedDays);
  const filtered = examSet.questions.filter((q) => q.day && daySet.has(q.day));
  return filtered.length > 0 ? filtered : examSet.questions;
}

export function formatScopeLabel(examSet: OmrExamSet, selectedDays?: string[]): string {
  if (!examSet.supportsDayFilter || !selectedDays || selectedDays.length === 0) {
    return "전체";
  }
  const validDays = (examSet.dayOptions || []).filter((d) => selectedDays.includes(d));
  if (validDays.length === 0 || validDays.length === (examSet.dayOptions?.length || 0)) {
    return "전체";
  }
  return validDays.join(" · ");
}

export function gradeOmrSubmission(
  examSet: OmrExamSet,
  rawAnswers: Record<string, number | string>,
  selectedDays?: string[]
) {
  const targetQuestions = getFilteredOmrQuestions(examSet, selectedDays);
  const normalizedAnswers: Record<string, number> = {};
  const questionResults: OmrQuestionResult[] = [];
  const wrongNumbers: number[] = [];

  let answeredCount = 0;
  let correctCount = 0;
  let score = 0;
  let maxScore = 0;

  for (const q of targetQuestions) {
    maxScore += q.points;
    const raw = rawAnswers[String(q.num)];
    const parsed = typeof raw === "number" ? raw : Number(raw);
    const validAnswer = Number.isInteger(parsed) && parsed >= 1 && parsed <= 5 ? parsed : null;
    if (validAnswer !== null) {
      normalizedAnswers[String(q.num)] = validAnswer;
      answeredCount += 1;
    }
    const isCorrect = validAnswer === q.answer;
    if (isCorrect) {
      correctCount += 1;
      score += q.points;
    } else {
      wrongNumbers.push(q.num);
    }
    questionResults.push({
      num: q.num,
      studentAnswer: validAnswer,
      correctAnswer: q.answer,
      isCorrect,
      points: q.points,
      type: q.type,
      source: q.source,
      day: q.day,
      section: q.section,
    });
  }

  const totalQuestions = targetQuestions.length;
  const wrongCount = totalQuestions - correctCount;
  const percentage =
    totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(1)) : 0;

  return {
    scopeLabel: formatScopeLabel(examSet, selectedDays),
    normalizedAnswers,
    questionResults,
    totalQuestions,
    answeredCount,
    correctCount,
    wrongCount,
    score,
    maxScore,
    percentage,
    wrongNumbers,
  };
}

export interface OmrTrendPoint {
  id: string;
  examKey: string;
  shortTitle: string;
  examTitle: string;
  scopeLabel: string;
  score: number;
  maxScore: number;
  correctCount: number;
  totalQuestions: number;
  percentage: number;
  classAvgScore: number | null;
  classAvgPct: number | null;
  classRank: number | null;
  classCount: number;
  wrongTypeCounts: Array<{ type: string; count: number }>;
  wrongNumbers: number[];
  submittedAt: string;
}

export function toKstDateIso(isoTimestamp?: string | null): string {
  if (!isoTimestamp) return "";
  const ms = Date.parse(isoTimestamp);
  if (Number.isNaN(ms)) return isoTimestamp.slice(0, 10);
  const kst = new Date(ms + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

export function getOmrShortLabel(
  examKey?: string | null,
  examTitle?: string | null,
  scopeLabel?: string | null
): string {
  if (examKey === "mt-g2-mini-01") return "미니모고 1회";
  if (examKey === "mt-g2-mini-02") return "미니모고 2회";
  const m = (examTitle || "").match(/미니모고\s*(\d+)\s*회/);
  if (m) return `미니모고 ${m[1]}회`;
  if (examKey === "antifreeze-vol1" || /ANTIFREEZE/i.test(examTitle || "")) {
    const scope = (scopeLabel || "").trim();
    const singleDay = scope.match(/^DAY\s*0?(\d+)$/i);
    if (singleDay) return `ANTIFREEZE ${Number(singleDay[1])}회차`;
    if (scope && scope !== "전체") return `ANTIFREEZE (${scope})`;
    return "ANTIFREEZE VOL.1";
  }
  const base = (examTitle || "실전 OMR").replace(/^\[[^\]]+\]\s*/, "").trim();
  const scope = (scopeLabel || "").trim();
  if (scope && scope !== "전체") return `${base} (${scope})`;
  return base;
}

export function extractWrongTypeCounts(sub: OmrSubmissionRow): Array<{ type: string; count: number }> {
  const counts = new Map<string, number>();
  const results = Array.isArray(sub.question_results) ? sub.question_results : [];
  if (results.length > 0) {
    for (const r of results) {
      if (!r.isCorrect) {
        const key = (r.type || "기타").trim();
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
  } else if (Array.isArray(sub.wrong_numbers) && sub.wrong_numbers.length > 0) {
    const examSet = getOmrExamSet(sub.exam_key);
    for (const num of sub.wrong_numbers) {
      const q = examSet?.questions.find((item) => item.num === num);
      const key = (q?.type || "기타").trim();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));
}

export function buildStudentOmrAnalytics(params: {
  studentName: string;
  className: string;
  allSubmissions: OmrSubmissionRow[];
  targetDate?: string | null;
}): {
  latest: OmrTrendPoint | null;
  forTargetDate: OmrTrendPoint | null;
  forTargetDateRaw: OmrSubmissionRow | null;
  trend: OmrTrendPoint[];
  latestRaw: OmrSubmissionRow | null;
  studentSubmissionsDesc: OmrSubmissionRow[];
  cumulativeWrongTypes: Array<{ type: string; count: number }>;
} {
  const { studentName, className, allSubmissions, targetDate } = params;

  // Match submissions for this student (preferring same class, fallback to name match if student mis-selected class)
  const exactMatches = allSubmissions.filter(
    (s) => s.student_name === studentName && s.class_name === className
  );
  const studentSubs =
    exactMatches.length > 0
      ? exactMatches
      : allSubmissions.filter((s) => s.student_name === studentName);

  const studentSubmissionsDesc = [...studentSubs].sort((a, b) =>
    b.submitted_at.localeCompare(a.submitted_at)
  );

  // Deduplicate by (exam_key + scope_label) keeping the latest submission per round for trend chart
  const latestByRound = new Map<string, OmrSubmissionRow>();
  for (const sub of studentSubmissionsDesc) {
    const roundKey = `${sub.exam_key}::${sub.scope_label || "전체"}`;
    if (!latestByRound.has(roundKey)) {
      latestByRound.set(roundKey, sub);
    }
  }

  const orderedAsc = Array.from(latestByRound.values()).sort((a, b) =>
    a.submitted_at.localeCompare(b.submitted_at)
  );

  const buildPoint = (sub: OmrSubmissionRow): OmrTrendPoint => {
    const peers = allSubmissions.filter(
      (p) => p.exam_key === sub.exam_key && p.scope_label === sub.scope_label
    );
    const classPeers = peers.filter((p) => p.class_name === className);
    const rawPool = classPeers.length > 0 ? classPeers : peers;
    // Deduplicate by student_name keeping latest submission per student
    const latestByStudent = new Map<string, OmrSubmissionRow>();
    for (const p of [...rawPool].sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))) {
      const key = p.student_name.trim();
      if (!latestByStudent.has(key)) {
        latestByStudent.set(key, p);
      }
    }
    const pool = Array.from(latestByStudent.values());
    const classCount = pool.length;
    const myScore = Number(sub.score || 0);
    const classRank =
      classCount > 0
        ? pool.filter((p) => Number(p.score || 0) > myScore).length + 1
        : null;
    const classAvgScore =
      classCount > 0
        ? Number((pool.reduce((acc, p) => acc + Number(p.score || 0), 0) / classCount).toFixed(1))
        : null;
    const classAvgPct =
      classCount > 0
        ? Number(
            (pool.reduce((acc, p) => acc + Number(p.percentage || 0), 0) / classCount).toFixed(1)
          )
        : null;

    return {
      id: sub.id,
      examKey: sub.exam_key,
      shortTitle: getOmrShortLabel(sub.exam_key, sub.exam_title, sub.scope_label),
      examTitle: sub.exam_title,
      scopeLabel: sub.scope_label,
      score: myScore,
      maxScore: Number(sub.max_score || 0),
      correctCount: Number(sub.correct_count || 0),
      totalQuestions: Number(sub.total_questions || 0),
      percentage: Number(sub.percentage || 0),
      classAvgScore,
      classAvgPct,
      classRank,
      classCount,
      wrongTypeCounts: extractWrongTypeCounts(sub),
      wrongNumbers: sub.wrong_numbers || [],
      submittedAt: sub.submitted_at,
    };
  };

  const trend: OmrTrendPoint[] = orderedAsc.map(buildPoint);

  // Target-date scoped submission (KST YYYY-MM-DD match)
  const forTargetDateRaw = targetDate
    ? studentSubmissionsDesc.find((s) => toKstDateIso(s.submitted_at) === targetDate) || null
    : studentSubmissionsDesc[0] || null;
  const forTargetDate = forTargetDateRaw
    ? trend.find((pt) => pt.id === forTargetDateRaw.id) || buildPoint(forTargetDateRaw)
    : null;

  const cumMap = new Map<string, number>();
  for (const pt of trend) {
    for (const wt of pt.wrongTypeCounts) {
      cumMap.set(wt.type, (cumMap.get(wt.type) || 0) + wt.count);
    }
  }
  const cumulativeWrongTypes = Array.from(cumMap.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

  return {
    latest: trend[trend.length - 1] || null,
    forTargetDate,
    forTargetDateRaw,
    trend,
    latestRaw: studentSubmissionsDesc[0] || null,
    studentSubmissionsDesc,
    cumulativeWrongTypes,
  };
}
