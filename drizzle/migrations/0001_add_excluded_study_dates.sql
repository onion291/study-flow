CREATE TABLE public.excluded_study_dates (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  date date NOT NULL,
  PRIMARY KEY (user_id, date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.excluded_study_dates TO authenticated;
GRANT ALL ON public.excluded_study_dates TO service_role;
ALTER TABLE public.excluded_study_dates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own excluded study dates" ON public.excluded_study_dates FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);