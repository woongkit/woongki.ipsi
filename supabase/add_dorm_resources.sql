-- 자료실 기숙사반 전용 컬럼 추가
ALTER TABLE resources ADD COLUMN IF NOT EXISTS is_dorm BOOLEAN NOT NULL DEFAULT false;
