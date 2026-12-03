-- Content Analysis: remove the "Was this study guide helpful?" rating.
--
-- The rating added in 20261205090000_analysis_quality.sql gave no figure the
-- project could act on, so it is removed. The admin quality summary keeps
-- every automatic evaluation figure and no longer reports ratings.

drop table if exists public.analysis_feedback;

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
    )
  )
  into v_result;

  return v_result;
end;
$$;

revoke execute on function public.admin_analysis_quality(integer) from public, anon;
grant execute on function public.admin_analysis_quality(integer) to authenticated;
