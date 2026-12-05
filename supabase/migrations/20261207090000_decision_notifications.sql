-- Notifications for administrator decisions
--
-- Students are told in the notification bell when an administrator:
--   * approves, rejects or archives their library material,
--   * approves or rejects their storage request,
--   * hides, removes or restores their forum post or comment.
-- Triggers create the notifications, so every path is covered: the admin
-- pages, the report-review module (which can archive materials and remove
-- posts) and any future one. Changes the student makes themselves (for
-- example withdrawing a material) never notify them. The notification keeps
-- a small `details` object (title, excerpt, reason, new quota) for its text.

alter table public.notifications
  add column library_material_id bigint
    references public.library_materials (id) on delete cascade,
  add column storage_request_id bigint
    references public.storage_requests (id) on delete cascade,
  add column forum_thread_id bigint
    references public.forum_threads (id) on delete cascade,
  add column forum_comment_id bigint
    references public.forum_comments (id) on delete cascade,
  add column details jsonb not null default '{}'::jsonb,
  add constraint notifications_details_object_check check (jsonb_typeof(details) = 'object'),
  drop constraint notifications_type_check,
  add constraint notifications_type_check check (
    type in (
      'study_buddy_request',
      'study_buddy_accepted',
      'group_invite',
      'group_invite_accepted',
      'video_call_started',
      'video_call_invite',
      'report_resolved',
      'library_material_approved',
      'library_material_rejected',
      'library_material_archived',
      'storage_request_approved',
      'storage_request_rejected',
      'forum_content_hidden',
      'forum_content_removed',
      'forum_content_restored'
    )
  );

create index notifications_library_material_idx
on public.notifications (library_material_id) where library_material_id is not null;

create index notifications_storage_request_idx
on public.notifications (storage_request_id) where storage_request_id is not null;

create index notifications_forum_thread_idx
on public.notifications (forum_thread_id) where forum_thread_id is not null;

create index notifications_forum_comment_idx
on public.notifications (forum_comment_id) where forum_comment_id is not null;

-- Library ----------------------------------------------------------------------

create or replace function private.notify_library_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text := case new.status
    when 'published' then 'library_material_approved'
    when 'rejected' then 'library_material_rejected'
    when 'archived' then 'library_material_archived'
  end;
begin
  if v_type is null
    or new.status is not distinct from old.status
    or (select auth.uid()) is not distinct from new.submitted_by then
    return null;
  end if;

  insert into public.notifications (recipient_id, actor_id, type, library_material_id, details)
  values (
    new.submitted_by,
    null,
    v_type,
    new.id,
    jsonb_build_object('title', left(new.title, 160), 'reason', left(new.review_note, 300))
  );

  return null;
end;
$$;

revoke execute on function private.notify_library_decision() from public, anon, authenticated;

create trigger library_materials_notify_decision
after update of status on public.library_materials
for each row execute function private.notify_library_decision();

-- Storage requests -------------------------------------------------------------

create or replace function private.notify_storage_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status not in ('approved', 'rejected') or new.status is not distinct from old.status then
    return null;
  end if;

  insert into public.notifications (recipient_id, actor_id, type, storage_request_id, details)
  values (
    new.user_id,
    null,
    'storage_request_' || new.status,
    new.id,
    jsonb_build_object(
      'requested_bytes', new.requested_bytes,
      'granted_quota_bytes', new.granted_quota_bytes,
      'reason', left(new.review_note, 300)
    )
  );

  return null;
end;
$$;

revoke execute on function private.notify_storage_decision() from public, anon, authenticated;

create trigger storage_requests_notify_decision
after update of status on public.storage_requests
for each row execute function private.notify_storage_decision();

-- Forum moderation -------------------------------------------------------------

create or replace function private.notify_forum_moderation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
  v_is_thread boolean := tg_table_name = 'forum_threads';
  v_excerpt text;
begin
  if new.status is not distinct from old.status
    or (select auth.uid()) is not distinct from new.author_id then
    return null;
  end if;

  v_type := case
    when new.status = 'hidden' then 'forum_content_hidden'
    when new.status = 'deleted' then 'forum_content_removed'
    when new.status = 'published' and old.status in ('hidden', 'deleted') then 'forum_content_restored'
  end;

  if v_type is null then
    return null;
  end if;

  if v_is_thread then
    v_excerpt := left((to_jsonb(new) ->> 'title'), 120);
  else
    v_excerpt := left((to_jsonb(new) ->> 'content'), 120);
  end if;

  insert into public.notifications (
    recipient_id, actor_id, type, forum_thread_id, forum_comment_id, details
  )
  values (
    new.author_id,
    null,
    v_type,
    case when v_is_thread then new.id else (to_jsonb(new) ->> 'thread_id')::bigint end,
    case when v_is_thread then null else new.id end,
    jsonb_build_object('kind', case when v_is_thread then 'post' else 'comment' end, 'excerpt', v_excerpt)
  );

  return null;
end;
$$;

revoke execute on function private.notify_forum_moderation() from public, anon, authenticated;

create trigger forum_threads_notify_moderation
after update of status on public.forum_threads
for each row execute function private.notify_forum_moderation();

create trigger forum_comments_notify_moderation
after update of status on public.forum_comments
for each row execute function private.notify_forum_moderation();
