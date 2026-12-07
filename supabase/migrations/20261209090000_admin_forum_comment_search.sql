-- Admin forum moderation: clearer comment list.
--
-- Replaces admin_list_forum_comments (last changed in
-- 20261112143606_user_reports.sql) so the Comments tab can:
--   * search the comment text, the commenter's name or username, the post
--     title, or all of them (p_search_in: 'all' | 'comment' | 'author' | 'post');
--   * list only the comments on one post (p_thread_id);
--   * show who wrote the post being replied to and its status.
-- The return type changes, so the old function is dropped first.

drop function if exists public.admin_list_forum_comments(text, text, integer);

create function public.admin_list_forum_comments(
  p_status text default null,
  p_search text default null,
  p_limit integer default 50,
  p_search_in text default 'all',
  p_thread_id bigint default null
)
returns table (
  id bigint,
  thread_id bigint,
  thread_title text,
  thread_status text,
  thread_author_id uuid,
  thread_author_name text,
  content text,
  status text,
  author_id uuid,
  author_name text,
  author_username text,
  pending_report_count bigint,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_in text := case when p_search_in in ('comment', 'author', 'post') then p_search_in else 'all' end;
  v_pattern text;
begin
  perform private.require_admin();

  -- Treat % and _ typed by the admin as plain characters.
  v_pattern := '%' || replace(replace(replace(coalesce(v_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';

  return query
  select
    c.id,
    c.thread_id,
    t.title,
    t.status,
    t.author_id,
    coalesce(nullif(tp.full_name, ''), tp.username, 'Unknown student'),
    c.content,
    c.status,
    c.author_id,
    coalesce(nullif(p.full_name, ''), p.username, 'Unknown student'),
    p.username,
    (select count(*) from public.reports r
      where r.target_type = 'forum_comment' and r.target_id = c.id and r.status = 'pending')::bigint,
    c.created_at
  from public.forum_comments c
  join public.forum_threads t on t.id = c.thread_id
  left join public.profiles p on p.id = c.author_id
  left join public.profiles tp on tp.id = t.author_id
  where (p_status is null or p_status = '' or p_status = 'all' or c.status = p_status)
    and (p_thread_id is null or c.thread_id = p_thread_id)
    and (
      v_search is null
      or (v_in in ('all', 'comment') and c.content ilike v_pattern)
      or (v_in in ('all', 'author') and (p.full_name ilike v_pattern or p.username ilike v_pattern))
      or (v_in in ('all', 'post') and t.title ilike v_pattern)
    )
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

revoke execute on function public.admin_list_forum_comments(text, text, integer, text, bigint) from public, anon;
grant execute on function public.admin_list_forum_comments(text, text, integer, text, bigint) to authenticated;
