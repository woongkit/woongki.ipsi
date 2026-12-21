-- ==============================================================================
-- WK ENGLISH (입시는이쌤 김웅기T) 통합 Supabase 스키마 (신규 프로젝트 1회 실행용)
-- Supabase Dashboard > SQL Editor > New Query 에 전체 복사 후 [RUN] 실행하세요!
-- ==============================================================================

-- 1. 학생 테이블 (심학1 · 교하1 · 심학2 · 심학3 + 연락처/원비/온보딩 포함)
CREATE TABLE IF NOT EXISTS public.students (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  student_code TEXT UNIQUE NOT NULL,
  class_name TEXT DEFAULT '심학1',
  nickname TEXT,
  avatar_url TEXT,
  student_phone TEXT,
  parent_phone TEXT,
  parent_email TEXT,
  tuition INTEGER DEFAULT 320000,
  memo TEXT,
  onboarding JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. 시험 & 과제 테이블
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  exam_date DATE NOT NULL,
  type TEXT DEFAULT 'exam', -- 'exam' | 'homework'
  target_class TEXT DEFAULT 'all', -- 'all' | '심학1' | '교하1' | '심학2' | '심학3'
  sort_order INTEGER,
  is_active BOOLEAN DEFAULT false,
  is_published BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. 문항 테이블 (소수점 배점 + 복수정답 + 전원정답 지원)
CREATE TABLE IF NOT EXISTS public.questions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID REFERENCES public.exams(id) ON DELETE CASCADE,
  question_number INTEGER NOT NULL,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (question_type IN ('multiple_choice', 'short_answer', 'vocabulary')),
  option_1 TEXT,
  option_2 TEXT,
  option_3 TEXT,
  option_4 TEXT,
  option_5 TEXT,
  correct_answer TEXT NOT NULL,
  extra_answers TEXT[] DEFAULT '{}',
  is_voided BOOLEAN DEFAULT false,
  explanation TEXT,
  points NUMERIC(6,2) DEFAULT 2,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. 시험 단어 항목
CREATE TABLE IF NOT EXISTS public.vocabulary_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID REFERENCES public.exams(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  meaning TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. 시험 제출 및 채점 결과
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  score NUMERIC(6,2) DEFAULT 0,
  total_points NUMERIC(6,2) DEFAULT 0,
  percentage DECIMAL(5,2) DEFAULT 0,
  essay_score NUMERIC(6,2) DEFAULT 0 NOT NULL,
  rank INTEGER,
  submitted_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(exam_id, student_id)
);

-- 6. 문항별 답안
CREATE TABLE IF NOT EXISTS public.submission_answers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  submission_id UUID REFERENCES public.submissions(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
  student_answer TEXT,
  is_correct BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. 문항 북마크
CREATE TABLE IF NOT EXISTS public.question_bookmarks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  submission_id UUID REFERENCES public.submissions(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(submission_id, question_id)
);

-- 8. 공지사항
CREATE TABLE IF NOT EXISTS public.notices (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  target_class TEXT DEFAULT 'all',
  is_pinned BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9. 강의(복습 영상)
CREATE TABLE IF NOT EXISTS public.lectures (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  video_url TEXT,
  description TEXT,
  assignment TEXT,
  target_class TEXT DEFAULT 'all',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 10. 자료실 (반별 전용 지원)
CREATE TABLE IF NOT EXISTS public.resources (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT,
  is_dorm BOOLEAN NOT NULL DEFAULT false,
  target_class TEXT DEFAULT 'all',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.resource_files (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  resource_id UUID REFERENCES public.resources(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_size INTEGER,
  file_type TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 11. 단어시험 & 단어 오답
CREATE TABLE IF NOT EXISTS public.vocab_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  test_date DATE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.vocab_words (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vocab_test_id UUID NOT NULL REFERENCES public.vocab_tests(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  meaning TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_vocab_wrongs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  vocab_word_id UUID NOT NULL REFERENCES public.vocab_words(id) ON DELETE CASCADE,
  vocab_test_id UUID NOT NULL REFERENCES public.vocab_tests(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(student_id, vocab_word_id)
);

-- 12. 학생 방문 및 활동 로그
CREATE TABLE IF NOT EXISTS public.student_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,
  student_name TEXT,
  student_code TEXT,
  class_name TEXT,
  path TEXT NOT NULL,
  page_title TEXT,
  ip_address TEXT,
  user_agent TEXT,
  visited_at TIMESTAMPTZ DEFAULT now()
);

-- 13. [신규] 출결 · 단어(100점) · 과제 · 클리닉(A/B/C) · 단어 재시험 통합 테이블
CREATE TABLE IF NOT EXISTS public.daily_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_name TEXT NOT NULL DEFAULT '심학1',
  record_date DATE NOT NULL,
  week_label TEXT NOT NULL DEFAULT '12월 3주차',
  attendance TEXT NOT NULL DEFAULT 'present' CHECK (attendance IN ('present', 'late', 'absent', 'early_leave')),
  vocab_score INTEGER NOT NULL DEFAULT 100 CHECK (vocab_score >= 0 AND vocab_score <= 100),
  homework_status TEXT NOT NULL DEFAULT 'done' CHECK (homework_status IN ('done', 'partial', 'missing', 'none')),
  clinic_grade TEXT NOT NULL DEFAULT 'A' CHECK (clinic_grade IN ('A', 'B', 'C', 'incomplete')),
  retest_required BOOLEAN NOT NULL DEFAULT false,
  retest_date DATE,
  retest_score INTEGER CHECK (retest_score IS NULL OR (retest_score >= 0 AND retest_score <= 100)),
  retest_completed BOOLEAN NOT NULL DEFAULT false,
  retest_reason TEXT DEFAULT '',
  weekend_summon BOOLEAN NOT NULL DEFAULT false,
  makeup_date DATE,
  weekend_completed BOOLEAN NOT NULL DEFAULT false,
  memo TEXT DEFAULT '',
  feedback_attitude TEXT,
  feedback_diagnosis TEXT,
  feedback_prescription TEXT,
  feedback_sent BOOLEAN NOT NULL DEFAULT false,
  feedback_sent_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(student_id, record_date)
);

-- 14. [신규] 비율제 정산 설정 테이블
CREATE TABLE IF NOT EXISTS public.finance_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  commission_rate NUMERIC(5,2) NOT NULL DEFAULT 50,
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 3.3,
  ta_cost_monthly INTEGER NOT NULL DEFAULT 0,
  target_students INTEGER NOT NULL DEFAULT 50,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 15. [신규] 무로그인 QR 레벨테스트 제출 테이블 (전 학년 공통 진단평가)
CREATE TABLE IF NOT EXISTS public.level_test_submissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  school TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('고1', '고2', '고3')),
  student_name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  question_results JSONB NOT NULL DEFAULT '[]'::jsonb,
  vocab_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  grammar_mcq_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  reading_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  mcq_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  grammar_written_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  syntax_written_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  written_graded BOOLEAN NOT NULL DEFAULT false,
  total_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  memo TEXT DEFAULT '',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.finance_settings (id, commission_rate, tax_rate, ta_cost_monthly, target_students)
VALUES ('default', 50, 3.3, 0, 50)
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- Storage Bucket (자료실 파일 업로드용)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('resources', 'resources', true)
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- RLS (Row Level Security) 설정
-- ==============================================================================
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vocabulary_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lectures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vocab_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vocab_words ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_vocab_wrongs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.level_test_submissions ENABLE ROW LEVEL SECURITY;

-- Public read policies
CREATE POLICY "wk_read_students" ON public.students FOR SELECT USING (true);
CREATE POLICY "wk_write_students" ON public.students FOR ALL USING (true);
CREATE POLICY "wk_read_exams" ON public.exams FOR SELECT USING (true);
CREATE POLICY "wk_write_exams" ON public.exams FOR ALL USING (true);
CREATE POLICY "wk_read_questions" ON public.questions FOR SELECT USING (true);
CREATE POLICY "wk_write_questions" ON public.questions FOR ALL USING (true);
CREATE POLICY "wk_read_vocab_items" ON public.vocabulary_items FOR SELECT USING (true);
CREATE POLICY "wk_write_vocab_items" ON public.vocabulary_items FOR ALL USING (true);
CREATE POLICY "wk_read_submissions" ON public.submissions FOR SELECT USING (true);
CREATE POLICY "wk_write_submissions" ON public.submissions FOR ALL USING (true);
CREATE POLICY "wk_read_submission_answers" ON public.submission_answers FOR SELECT USING (true);
CREATE POLICY "wk_write_submission_answers" ON public.submission_answers FOR ALL USING (true);
CREATE POLICY "wk_all_bookmarks" ON public.question_bookmarks FOR ALL USING (true);
CREATE POLICY "wk_read_notices" ON public.notices FOR SELECT USING (true);
CREATE POLICY "wk_read_lectures" ON public.lectures FOR SELECT USING (true);
CREATE POLICY "wk_read_resources" ON public.resources FOR SELECT USING (true);
CREATE POLICY "wk_read_resource_files" ON public.resource_files FOR SELECT USING (true);
CREATE POLICY "wk_read_vocab_tests" ON public.vocab_tests FOR SELECT USING (true);
CREATE POLICY "wk_read_vocab_words" ON public.vocab_words FOR SELECT USING (true);
CREATE POLICY "wk_read_student_vocab_wrongs" ON public.student_vocab_wrongs FOR SELECT USING (true);
CREATE POLICY "wk_insert_visits" ON public.student_visits FOR INSERT WITH CHECK (true);
CREATE POLICY "wk_read_daily_records" ON public.daily_records FOR SELECT USING (true);
CREATE POLICY "wk_read_level_test" ON public.level_test_submissions FOR SELECT USING (true);
CREATE POLICY "wk_write_level_test" ON public.level_test_submissions FOR ALL USING (true) WITH CHECK (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_questions_exam_id ON public.questions(exam_id);
CREATE INDEX IF NOT EXISTS idx_submissions_exam_id ON public.submissions(exam_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student_id ON public.submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_submission_answers_submission_id ON public.submission_answers(submission_id);
CREATE INDEX IF NOT EXISTS idx_daily_records_student_date ON public.daily_records(student_id, record_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_records_retest ON public.daily_records(retest_required, retest_completed);
CREATE INDEX IF NOT EXISTS idx_student_visits_visited_at ON public.student_visits(visited_at DESC);
CREATE INDEX IF NOT EXISTS idx_level_test_submitted_at ON public.level_test_submissions(submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_level_test_grade ON public.level_test_submissions(grade);

-- ============================================================
-- Universal No-Login Web OMR Submissions (omr_submissions)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.omr_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_key text NOT NULL,
  exam_title text NOT NULL,
  scope_label text NOT NULL DEFAULT '전체',
  class_name text NOT NULL,
  student_name text NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  question_results jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_questions integer NOT NULL DEFAULT 0,
  answered_count integer NOT NULL DEFAULT 0,
  correct_count integer NOT NULL DEFAULT 0,
  wrong_count integer NOT NULL DEFAULT 0,
  score integer NOT NULL DEFAULT 0,
  max_score integer NOT NULL DEFAULT 0,
  percentage numeric(5,1) NOT NULL DEFAULT 0,
  wrong_numbers integer[] NOT NULL DEFAULT '{}',
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_omr_submissions_exam_key_submitted
  ON public.omr_submissions (exam_key, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_omr_submissions_class_name
  ON public.omr_submissions (class_name);

ALTER TABLE public.omr_submissions ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- No-Login QR Vocab Wrong-Number Check (vocab_check_*)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.vocab_check_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  class_name text NOT NULL DEFAULT '전체',
  test_date date NOT NULL DEFAULT CURRENT_DATE,
  total_questions integer NOT NULL DEFAULT 50 CHECK (total_questions >= 1 AND total_questions <= 300),
  pass_score integer NOT NULL DEFAULT 90 CHECK (pass_score >= 0 AND pass_score <= 100),
  word_map jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.vocab_check_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.vocab_check_sessions(id) ON DELETE CASCADE,
  class_name text NOT NULL,
  student_name text NOT NULL,
  wrong_numbers integer[] NOT NULL DEFAULT '{}',
  wrong_count integer NOT NULL DEFAULT 0,
  total_questions integer NOT NULL DEFAULT 50,
  score integer NOT NULL DEFAULT 100,
  passed boolean NOT NULL DEFAULT true,
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vocab_check_sessions_active
  ON public.vocab_check_sessions (is_active, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_vocab_check_submissions_session
  ON public.vocab_check_submissions (session_id, submitted_at DESC);

ALTER TABLE public.vocab_check_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vocab_check_submissions ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- TA Daily Task Checklist (ta_tasks)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.ta_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_date date NOT NULL,
  class_name text NOT NULL DEFAULT '전체',
  title text NOT NULL,
  note text DEFAULT '',
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('high', 'normal')),
  is_done boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  completed_by text DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ta_tasks_date ON public.ta_tasks (task_date);
ALTER TABLE public.ta_tasks ENABLE ROW LEVEL SECURITY;
