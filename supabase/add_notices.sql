CREATE TABLE notices (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_pinned BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE notices ENABLE ROW LEVEL SECURITY;

-- 누구나 읽기 가능
CREATE POLICY "notices_public_read" ON notices FOR SELECT USING (true);

-- 쓰기/수정/삭제는 service_role(관리자 API)만 가능
-- (anon key로는 INSERT/UPDATE/DELETE 불가)
