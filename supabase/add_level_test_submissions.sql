-- ==============================================================================
-- WK ENGLISH 무로그인 QR 레벨테스트 제출 테이블 (2027 예비고1·2·3 공통 진단평가)
-- Supabase Dashboard > SQL Editor > New Query 에 복사 후 [RUN] 실행하세요.
-- ==============================================================================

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

ALTER TABLE public.level_test_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wk_read_level_test" ON public.level_test_submissions;
DROP POLICY IF EXISTS "wk_write_level_test" ON public.level_test_submissions;

CREATE POLICY "wk_read_level_test"
  ON public.level_test_submissions FOR SELECT USING (true);

CREATE POLICY "wk_write_level_test"
  ON public.level_test_submissions FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_level_test_submitted_at
  ON public.level_test_submissions(submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_level_test_grade
  ON public.level_test_submissions(grade);
