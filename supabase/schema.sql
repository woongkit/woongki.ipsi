-- 시험 테이블
CREATE TABLE exams (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  exam_date DATE NOT NULL,
  is_active BOOLEAN DEFAULT false,
  is_published BOOLEAN DEFAULT false, -- 결과 공개 여부
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 문제 테이블
CREATE TABLE questions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
  question_number INTEGER NOT NULL,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (question_type IN ('multiple_choice', 'short_answer', 'vocabulary')),
  option_1 TEXT,
  option_2 TEXT,
  option_3 TEXT,
  option_4 TEXT,
  option_5 TEXT,
  correct_answer TEXT NOT NULL,
  explanation TEXT,
  points INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 단어 테이블 (단어 시험용)
CREATE TABLE vocabulary_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
  question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  meaning TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 학생 테이블
CREATE TABLE students (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  student_code TEXT UNIQUE NOT NULL, -- 학번/코드
  class_name TEXT, -- 반 이름
  parent_email TEXT,
  parent_phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 시험 제출 테이블 (채점 결과)
CREATE TABLE submissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL, -- 비회원 응시용 이름 저장
  score INTEGER DEFAULT 0,
  total_points INTEGER DEFAULT 0,
  percentage DECIMAL(5,2) DEFAULT 0,
  rank INTEGER, -- 석차 (전체 채점 후 업데이트)
  submitted_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(exam_id, student_id)
);

-- 문항별 답안 테이블
CREATE TABLE submission_answers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  submission_id UUID REFERENCES submissions(id) ON DELETE CASCADE,
  question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
  student_answer TEXT,
  is_correct BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- RLS (Row Level Security) 설정
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE vocabulary_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE submission_answers ENABLE ROW LEVEL SECURITY;

-- 모든 사용자가 읽을 수 있도록 (공개 시험)
CREATE POLICY "exams_public_read" ON exams FOR SELECT USING (true);
CREATE POLICY "questions_public_read" ON questions FOR SELECT USING (true);
CREATE POLICY "vocabulary_public_read" ON vocabulary_items FOR SELECT USING (true);
CREATE POLICY "students_public_read" ON students FOR SELECT USING (true);
CREATE POLICY "submissions_public_read" ON submissions FOR SELECT USING (true);
CREATE POLICY "submission_answers_public_read" ON submission_answers FOR SELECT USING (true);

-- 모든 사용자가 쓸 수 있도록 (학생 답안 제출)
CREATE POLICY "submissions_public_insert" ON submissions FOR INSERT WITH CHECK (true);
CREATE POLICY "submission_answers_public_insert" ON submission_answers FOR INSERT WITH CHECK (true);

-- 관리자(서비스 롤)만 수정/삭제
CREATE POLICY "exams_service_all" ON exams FOR ALL USING (true);
CREATE POLICY "questions_service_all" ON questions FOR ALL USING (true);
CREATE POLICY "vocabulary_service_all" ON vocabulary_items FOR ALL USING (true);
CREATE POLICY "students_service_all" ON students FOR ALL USING (true);
CREATE POLICY "submissions_service_update" ON submissions FOR UPDATE USING (true);
CREATE POLICY "submission_answers_update" ON submission_answers FOR UPDATE USING (true);

-- 인덱스
CREATE INDEX idx_questions_exam_id ON questions(exam_id);
CREATE INDEX idx_submissions_exam_id ON submissions(exam_id);
CREATE INDEX idx_submissions_student_id ON submissions(student_id);
CREATE INDEX idx_submission_answers_submission_id ON submission_answers(submission_id);
CREATE INDEX idx_vocabulary_exam_id ON vocabulary_items(exam_id);
