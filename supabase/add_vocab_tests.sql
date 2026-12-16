-- 단어시험 회차 테이블
CREATE TABLE IF NOT EXISTS vocab_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  test_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 단어시험 단어 목록
CREATE TABLE IF NOT EXISTS vocab_words (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vocab_test_id UUID NOT NULL REFERENCES vocab_tests(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  meaning TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 학생별 오답 단어
CREATE TABLE IF NOT EXISTS student_vocab_wrongs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  vocab_word_id UUID NOT NULL REFERENCES vocab_words(id) ON DELETE CASCADE,
  vocab_test_id UUID NOT NULL REFERENCES vocab_tests(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, vocab_word_id)
);

-- RLS
ALTER TABLE vocab_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE vocab_words ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_vocab_wrongs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read vocab_tests" ON vocab_tests FOR SELECT USING (true);
CREATE POLICY "Service role manages vocab_tests" ON vocab_tests FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Public read vocab_words" ON vocab_words FOR SELECT USING (true);
CREATE POLICY "Service role manages vocab_words" ON vocab_words FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Public read student_vocab_wrongs" ON student_vocab_wrongs FOR SELECT USING (true);
CREATE POLICY "Service role manages student_vocab_wrongs" ON student_vocab_wrongs FOR ALL USING (auth.role() = 'service_role');
