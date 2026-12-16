-- ==============================================================================
-- 🚀 [HHDD] 학생 방문 및 활동 로그 테이블 생성 SQL
-- Supabase 대시보드 > SQL Editor 에서 아래 스크립트를 복사하여 [RUN] 해주세요.
-- ==============================================================================

-- 1. 학생 방문 기록 테이블 생성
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

-- 2. 빠른 조회를 위한 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_student_visits_student_id ON public.student_visits(student_id);
CREATE INDEX IF NOT EXISTS idx_student_visits_visited_at ON public.student_visits(visited_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_visits_path ON public.student_visits(path);

-- 3. RLS(Row Level Security) 설정
ALTER TABLE public.student_visits ENABLE ROW LEVEL SECURITY;

-- 모든 사용자(학생 브라우저)에서 방문 기록 INSERT 허용
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'student_visits' AND policyname = 'Allow public insert to student_visits'
  ) THEN
    CREATE POLICY "Allow public insert to student_visits" 
      ON public.student_visits FOR INSERT WITH CHECK (true);
  END IF;
END $$;

-- 서비스 롤(관리자/서버)에서 전체 조회 및 관리 허용
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'student_visits' AND policyname = 'Allow service role full access to student_visits'
  ) THEN
    CREATE POLICY "Allow service role full access to student_visits" 
      ON public.student_visits FOR ALL USING (true);
  END IF;
END $$;
