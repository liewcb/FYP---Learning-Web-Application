-- Content Analysis: quality evaluation.
--
-- 1. analysis_feedback: a student rates a study guide as helpful or not
--    (one rating per student and analysis, changeable).
-- 2. admin_analysis_quality(p_days): averages of the evaluation figures the AI
--    service stores in document_analyses.model_info -> 'quality'
--    (grounding rate, citation validity, topic and key-sentence coverage,
--    topic silhouette, keyword agreement, timing) plus the helpful ratings.

create table public.analysis_feedback (
  analysis_id bigint not null references public.document_analyses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  helpful boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (analysis_id, user_id)
);

create index analysis_feedback_user_idx on public.analysis_feedback (user_id);

create trigger analysis_feedback_set_updated_at
before update on public.analysis_feedback
for each row execute function private.set_updated_at();

alter table public.analysis_feedback enable row level security;

-- Only the owner of the analysed document can rate its analysis.
create policy analysis_feedback_owner_all
on public.analysis_feedback
for all
to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.document_analyses a
    join public.documents d on d.id = a.document_id
    where a.id = analysis_feedback.analysis_id
      and d.owner_id = (select auth.uid())
  )
);

revoke all on public.analysis_feedback from anon, authenticated;
grant select, insert, update, delete on public.analysis_feedback to authenticated;
grant select, insert, update, delete on public.analysis_feedback to service_role;

create or replace function public.admin_analysis_quality(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin uuid := private.require_admin();
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_from timestamptz := now() - make_interval(days => v_days);
  v_result jsonb;
begin
  with ready as (
    select a.id, a.study_guide, a.model_info -> 'quality' as q
    from public.document_analyses a
    where a.status = 'ready'
      and a.completed_at >= v_from
  ),
  feedback as (
    select f.helpful
    from public.analysis_feedback f
    join ready r on r.id = f.analysis_id
  )
  select jsonb_build_object(
    'days', v_days,
    'analyses', (select count(*) from ready),
    'with_study_guide', (select count(*) from ready where study_guide is not null),
    'measured', (select count(*) from ready where q is not null),
    'grounding_rate', (select round(avg((q ->> 'grounding_rate')::numeric), 4) from ready),
    'citation_validity', (select round(avg((q ->> 'citation_validity')::numeric), 4) from ready),
    'topic_coverage', (select round(avg((q ->> 'topic_coverage')::numeric), 4) from ready),
    'key_sentence_coverage', (select round(avg((q ->> 'key_sentence_coverage')::numeric), 4) from ready),
    'topic_silhouette', (select round(avg((q ->> 'topic_silhouette')::numeric), 4) from ready),
    'keyword_agreement', (select round(avg((q ->> 'keyword_agreement')::numeric), 4) from ready),
    'keyword_token_agreement', (select round(avg((q ->> 'keyword_token_agreement')::numeric), 4) from ready),
    'nlp_ms', (select round(avg((q ->> 'nlp_ms')::numeric)) from ready),
    'study_guide_ms', (select round(avg((q ->> 'study_guide_ms')::numeric)) from ready),
    'points_dropped', (
      select coalesce(sum(
        (study_guide -> 'grounding' ->> 'points_returned')::int
        - (study_guide -> 'grounding' ->> 'points_kept')::int
      ), 0)
      from ready
      where study_guide -> 'grounding' is not null
    ),
    'ratings', (select count(*) from feedback),
    'helpful', (select count(*) from feedback where helpful)
  )
  into v_result;

  return v_result;
end;
$$;

revoke execute on function public.admin_analysis_quality(integer) from public, anon;
grant execute on function public.admin_analysis_quality(integer) to authenticated;
