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
