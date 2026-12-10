alter table public.document_analyses
  add column study_guide jsonb;

alter table public.document_analyses
  add constraint document_analyses_study_guide_object_check
  check (study_guide is null or jsonb_typeof(study_guide) = 'object');

comment on column public.document_analyses.study_guide is
  'Gemini study notes grounded in the analysed sentences; null when unavailable.';
