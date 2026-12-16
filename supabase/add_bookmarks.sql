CREATE TABLE question_bookmarks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  submission_id UUID REFERENCES submissions(id) ON DELETE CASCADE,
  question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(submission_id, question_id)
);
ALTER TABLE question_bookmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bookmarks_public_read" ON question_bookmarks FOR SELECT USING (true);
CREATE POLICY "bookmarks_public_insert" ON question_bookmarks FOR INSERT WITH CHECK (true);
CREATE POLICY "bookmarks_public_delete" ON question_bookmarks FOR DELETE USING (true);
