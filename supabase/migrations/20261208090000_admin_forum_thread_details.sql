-- Admin forum moderation: show each thread's topics and audience.
--
-- admin_list_forum_threads (last changed in 20261112143606_user_reports.sql)
-- is left unchanged. This small companion function returns the topics and
-- visibility ("community" = Everyone, "connections" = Study buddies only) of
-- the threads that list returned, so the moderation page can show them.

create or replace function public.admin_forum_thread_details(p_ids bigint[])
returns table (id bigint, topics text[], visibility text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();

  return query
  select t.id, t.topics, t.visibility
  from public.forum_threads t
  where t.id = any (coalesce(p_ids, '{}'::bigint[]));
end;
$$;

revoke execute on function public.admin_forum_thread_details(bigint[]) from public, anon;
grant execute on function public.admin_forum_thread_details(bigint[]) to authenticated;
