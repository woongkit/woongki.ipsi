-- 소수점 배점 지원 (INTEGER → NUMERIC)
ALTER TABLE questions ALTER COLUMN points TYPE NUMERIC(6,2);
ALTER TABLE submissions ALTER COLUMN score TYPE NUMERIC(6,2);
ALTER TABLE submissions ALTER COLUMN total_points TYPE NUMERIC(6,2);

-- 주관식 수동 채점을 위한 essay_score 컬럼 추가
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS essay_score NUMERIC(6,2) DEFAULT 0 NOT NULL;
