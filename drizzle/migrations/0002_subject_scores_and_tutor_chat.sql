ALTER TABLE public.subjects
  ADD COLUMN current_score numeric(5,2) CHECK (current_score >= 0 AND current_score <= 100),
  ADD COLUMN target_score numeric(5,2) CHECK (target_score >= 0 AND target_score <= 100),
  ADD COLUMN textbook_name text CHECK (char_length(textbook_name) <= 100),
  ADD COLUMN study_range text CHECK (char_length(study_range) <= 200),
  ADD COLUMN study_content text CHECK (char_length(study_content) <= 1000);

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  subject_id uuid REFERENCES public.subjects(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL CHECK (char_length(content) <= 20000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own chat messages" ON public.chat_messages FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE INDEX chat_messages_user_subject_idx ON public.chat_messages (user_id, subject_id, created_at);
CREATE INDEX chat_messages_subject_idx ON public.chat_messages (subject_id);