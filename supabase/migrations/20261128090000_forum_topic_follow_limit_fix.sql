drop policy forum_topic_follows_owner_insert on public.forum_topic_follows;

create policy forum_topic_follows_owner_insert
on public.forum_topic_follows
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create or replace function private.limit_forum_topic_follows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*)
    from public.forum_topic_follows f
    where f.user_id = new.user_id
  ) >= 30 then
    raise exception 'follow_limit' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke execute on function private.limit_forum_topic_follows() from public, anon, authenticated;

create trigger forum_topic_follows_limit
before insert on public.forum_topic_follows
for each row execute function private.limit_forum_topic_follows();
