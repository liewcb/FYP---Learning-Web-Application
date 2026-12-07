-- Report appeals
--
-- When an administrator upholds reports about a student's profile or content,
-- that student can see the decision under My reports ("About me") and send
-- one statement asking for it to be cancelled. An administrator accepts or
-- rejects the appeal; accepting marks the reports 'overturned' and restores
-- removed forum posts, comments and library materials (an erased chat message
-- cannot come back; a suspension is lifted in User management).
--
-- The reported student never learns who reported them: they see the decision,
-- the reason categories and their own content, through the functions below,
-- not the reports table. A decision may close several reports about the same
-- thing at once; it is appealed once, through its earliest report.

-- Reports reversed on appeal keep their resolution, with status 'overturned'.
-- (A null resolution no longer slips through the "in" test.)
alter table public.reports drop constraint reports_decision_check;

alter table public.reports add constraint reports_decision_check check (
  (status = 'pending' and resolution is null and reviewed_at is null)
  or (
    status = 'dismissed'
    and resolution is not null and resolution = 'no_violation'
    and reviewed_at is not null
  )
  or (
    status in ('actioned', 'overturned')
    and resolution is not null
    and resolution in ('content_removed', 'user_suspended', 'removed_and_suspended')
    and reviewed_at is not null
  )
);

create table public.report_appeals (
  id bigint generated always as identity primary key,
  -- The earliest report of the appealed decision.
  report_id bigint not null references public.reports (id) on delete cascade,
  appellant_id uuid not null references public.profiles (id) on delete cascade,
  statement text not null,
  status text not null default 'pending',
  -- Shown to the student with the outcome.
  admin_response text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint report_appeals_one_per_decision unique (report_id),
  constraint report_appeals_statement_length_check
    check (char_length(btrim(statement)) between 20 and 1000),
  constraint report_appeals_response_length_check
    check (admin_response is null or char_length(admin_response) <= 500),
  constraint report_appeals_status_check check (
    (status = 'pending' and reviewed_at is null)
    or (status in ('accepted', 'rejected') and reviewed_at is not null)
  )
);

create index report_appeals_status_created_idx on public.report_appeals (status, created_at desc);
create index report_appeals_appellant_idx on public.report_appeals (appellant_id);
create index report_appeals_reviewed_by_idx on public.report_appeals (reviewed_by) where reviewed_by is not null;

alter table public.report_appeals enable row level security;

create policy report_appeals_appellant_select
on public.report_appeals
for select
to authenticated
using ((select auth.uid()) = appellant_id);

revoke all on public.report_appeals from anon, authenticated;

-- Appeals are sent and decided through the functions below; who decided stays with moderators.
grant select (id, report_id, statement, status, admin_response, reviewed_at, created_at)
on public.report_appeals to authenticated;

grant select, insert, update, delete on public.report_appeals to service_role;
grant usage, select on sequence public.report_appeals_id_seq to service_role;

-- Notifications --------------------------------------------------------------

alter table public.notifications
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
      'forum_content_restored',
      'report_upheld',
      'report_appeal_accepted',
      'report_appeal_rejected'
    )
  );

-- Helpers ----------------------------------------------------------------------

-- The reports decided together with this one: same target, same moment.
create or replace function private.report_decision_ids(p_report bigint)
returns bigint[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(r.id order by r.id), '{}'::bigint[])
  from public.reports base
  join public.reports r
    on r.target_type = base.target_type
   and r.target_id is not distinct from base.target_id
   and r.target_user_id is not distinct from base.target_user_id
   and r.reviewed_at = base.reviewed_at
   and r.status in ('actioned', 'overturned')
  where base.id = p_report
    and base.status in ('actioned', 'overturned');
$$;

-- The author's own words from a report snapshot; never the chat context,
-- which can hold other people's messages.
create or replace function private.report_own_excerpt(p_type text, p_snapshot jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(nullif(btrim(case p_type
    when 'chat_message' then coalesce(nullif(p_snapshot ->> 'body', ''), p_snapshot ->> 'attachment_name')
    when 'forum_thread' then p_snapshot ->> 'title'
    when 'forum_comment' then p_snapshot ->> 'content'
    when 'library_material' then p_snapshot ->> 'title'
  end), ''), 240);
$$;

revoke execute on function private.report_decision_ids(bigint) from public, anon, authenticated;
revoke execute on function private.report_own_excerpt(text, jsonb) from public, anon, authenticated;

-- Tell the student when reports about them are upheld, once per decision. The
-- decision may already have sent "your post was removed" or "your material was
-- archived"; that is replaced by this one, which also says they can appeal.
create or replace function private.notify_report_upheld()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target text := new.target_type || ':' || coalesce(new.target_id::text, new.target_user_id::text);
begin
  if new.status <> 'actioned' or old.status = new.status or new.target_user_id is null then
    return null;
  end if;

  if exists (
    select 1 from public.notifications n
    where n.recipient_id = new.target_user_id
      and n.type = 'report_upheld'
      and n.created_at = now()
      and n.details ->> 'target' = v_target
  ) then
    return null;
  end if;

  delete from public.notifications n
  where n.recipient_id = new.target_user_id
    and n.created_at = now()
    and (
      (n.type = 'forum_content_removed' and new.target_type = 'forum_thread'
        and n.forum_thread_id = new.target_id and n.forum_comment_id is null)
      or (n.type = 'forum_content_removed' and new.target_type = 'forum_comment'
        and n.forum_comment_id = new.target_id)
      or (n.type = 'library_material_archived' and new.target_type = 'library_material'
        and n.library_material_id = new.target_id)
    );

  insert into public.notifications (recipient_id, actor_id, type, details)
  values (
    new.target_user_id,
    null,
    'report_upheld',
    jsonb_build_object(
      'kind', new.target_type,
      'excerpt', private.report_own_excerpt(new.target_type, new.snapshot),
      'resolution', new.resolution,
      'target', v_target
    )
  );

  return null;
end;
$$;

revoke execute on function private.notify_report_upheld() from public, anon, authenticated;

create trigger reports_notify_upheld
after update of status on public.reports
for each row execute function private.notify_report_upheld();

-- Students ---------------------------------------------------------------------

-- Upheld decisions about the signed-in student, newest first, with any appeal.
-- Reporters, their details and the moderators' notes are not included.
create or replace function public.my_reported_decisions()
returns table (
  report_id bigint,
  target_type text,
  excerpt text,
  reasons text[],
  resolution text,
  status text,
  decided_at timestamptz,
  appeal_id bigint,
  appeal_status text,
  appeal_statement text,
  appeal_response text,
  appealed_at timestamptz,
  appeal_decided_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with decisions as (
    select
      min(r.id) as report_id,
      r.target_type,
      (array_agg(r.snapshot order by r.id))[1] as snapshot,
      array_agg(distinct r.reason order by r.reason) as reasons,
      (array_agg(r.resolution order by r.id))[1] as resolution,
      (array_agg(r.status order by r.id))[1] as status,
      r.reviewed_at
    from public.reports r
    where r.target_user_id = (select auth.uid())
      and r.status in ('actioned', 'overturned')
    group by r.target_type, r.target_id, r.target_user_id, r.reviewed_at
  )
  select
    d.report_id,
    d.target_type,
    private.report_own_excerpt(d.target_type, d.snapshot),
    d.reasons,
    d.resolution,
    d.status,
    d.reviewed_at,
    a.id,
    a.status,
    a.statement,
    a.admin_response,
    a.created_at,
    a.reviewed_at
  from decisions d
  left join public.report_appeals a on a.report_id = d.report_id
  order by d.reviewed_at desc
  limit 100;
$$;

-- Returns: submitted | already_appealed | not_found | invalid | unauthenticated
create or replace function public.submit_report_appeal(p_report bigint, p_statement text)
returns table (outcome text, appeal_id bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_statement text := nullif(btrim(coalesce(p_statement, '')), '');
  v_report public.reports%rowtype;
  v_first bigint;
  v_id bigint;
begin
  if v_me is null or not private.is_active_student(v_me) then
    return query select 'unauthenticated'::text, null::bigint;
    return;
  end if;

  if v_statement is null or char_length(v_statement) not between 20 and 1000 then
    return query select 'invalid'::text, null::bigint;
    return;
  end if;

  select * into v_report from public.reports where id = p_report;

  if not found or v_report.target_user_id is distinct from v_me or v_report.status <> 'actioned' then
    return query select 'not_found'::text, null::bigint;
    return;
  end if;

  v_first := (private.report_decision_ids(p_report))[1];

  insert into public.report_appeals (report_id, appellant_id, statement)
  values (v_first, v_me, v_statement)
  on conflict (report_id) do nothing
  returning id into v_id;

  if v_id is null then
    return query select 'already_appealed'::text, null::bigint;
    return;
  end if;

  return query select 'submitted'::text, v_id;
end;
$$;

-- Administrators ---------------------------------------------------------------

-- p_status: pending | decided | all. Pending appeals come first.
-- p_appeal returns that one appeal, whatever its status.
create or replace function public.admin_list_report_appeals(
  p_status text default 'pending',
  p_limit integer default 25,
  p_offset integer default 0,
  p_appeal bigint default null
)
returns table (
  appeal_id bigint,
  report_id bigint,
  appeal_status text,
  statement text,
  admin_response text,
  appealed_at timestamptz,
  appeal_decided_at timestamptz,
  appeal_reviewer_name text,
  target_type text,
  target_label text,
  excerpt text,
  reasons text[],
  report_count integer,
  report_status text,
  resolution text,
  decision_note text,
  decided_at timestamptz,
  decided_by_name text,
  appellant_id uuid,
  appellant_name text,
  appellant_username text,
  appellant_email text,
  appellant_account_status text,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();

  return query
  select
    a.id,
    r.id,
    a.status,
    a.statement,
    a.admin_response,
    a.created_at,
    a.reviewed_at,
    private.display_name(a.reviewed_by),
    r.target_type,
    r.target_label,
    private.report_own_excerpt(r.target_type, r.snapshot),
    (
      select array_agg(distinct o.reason order by o.reason)
      from public.reports o
      where o.id = any (private.report_decision_ids(r.id))
    ),
    cardinality(private.report_decision_ids(r.id)),
    r.status,
    r.resolution,
    r.internal_note,
    r.reviewed_at,
    private.display_name(r.reviewed_by),
    a.appellant_id,
    private.display_name(a.appellant_id),
    p.username,
    u.email::text,
    p.account_status,
    count(*) over ()
  from public.report_appeals a
  join public.reports r on r.id = a.report_id
  left join public.profiles p on p.id = a.appellant_id
  left join auth.users u on u.id = a.appellant_id
  where (p_appeal is not null and a.id = p_appeal)
    or (
      p_appeal is null
      and (
        coalesce(p_status, 'pending') = 'all'
        or (coalesce(p_status, 'pending') = 'pending' and a.status = 'pending')
        or (p_status = 'decided' and a.status <> 'pending')
      )
    )
  order by (a.status = 'pending') desc, a.created_at desc, a.id desc
  limit least(greatest(coalesce(p_limit, 25), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- Returns: accepted | rejected | not_found | already_decided | response_required | invalid
create or replace function public.admin_decide_report_appeal(
  p_appeal bigint,
  p_accept boolean,
  p_response text default null
)
returns table (outcome text, restored boolean, still_suspended boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_admin uuid := private.require_admin();
  v_response text := nullif(btrim(coalesce(p_response, '')), '');
  v_appeal public.report_appeals%rowtype;
  v_report public.reports%rowtype;
  v_ids bigint[];
  v_restored boolean := false;
  v_still_suspended boolean := false;
begin
  if p_accept is null or char_length(coalesce(v_response, '')) > 500 then
    return query select 'invalid'::text, false, false;
    return;
  end if;

  -- A refusal is explained to the student.
  if not p_accept and v_response is null then
    return query select 'response_required'::text, false, false;
    return;
  end if;

  select * into v_appeal from public.report_appeals where id = p_appeal for update;

  if not found then
    return query select 'not_found'::text, false, false;
    return;
  end if;

  if v_appeal.status <> 'pending' then
    return query select 'already_decided'::text, false, false;
    return;
  end if;

  select * into v_report from public.reports where id = v_appeal.report_id;
  v_ids := private.report_decision_ids(v_report.id);

  if p_accept then
    update public.reports set status = 'overturned'
    where id = any (v_ids) and status = 'actioned';

    if v_report.resolution in ('content_removed', 'removed_and_suspended') then
      case v_report.target_type
        when 'forum_thread' then
          update public.forum_threads set status = 'published'
          where id = v_report.target_id and status = 'deleted';
          v_restored := found;
        when 'forum_comment' then
          update public.forum_comments set status = 'published'
          where id = v_report.target_id and status = 'deleted';
          v_restored := found;
        when 'library_material' then
          update public.library_materials
          set status = 'published', archived_at = null, review_note = null
          where id = v_report.target_id and status = 'archived' and storage_path is not null;
          v_restored := found;
        else
          -- A removed chat message was erased, attachment included.
          v_restored := false;
      end case;

      -- Restoring notifies the student too ("restored", "approved"); the
      -- appeal's own notification below says what happened instead.
      delete from public.notifications n
      where n.recipient_id = v_appeal.appellant_id
        and n.created_at = now()
        and n.type in ('forum_content_restored', 'library_material_approved');
    end if;

    v_still_suspended := exists (
      select 1 from public.profiles p
      where p.id = v_appeal.appellant_id and p.account_status = 'suspended'
    );
  end if;

  update public.report_appeals
  set
    status = case when p_accept then 'accepted' else 'rejected' end,
    admin_response = v_response,
    reviewed_by = v_admin,
    reviewed_at = now()
  where id = p_appeal;

  insert into public.notifications (recipient_id, actor_id, type, details)
  values (
    v_appeal.appellant_id,
    null,
    case when p_accept then 'report_appeal_accepted' else 'report_appeal_rejected' end,
    jsonb_build_object(
      'kind', v_report.target_type,
      'excerpt', private.report_own_excerpt(v_report.target_type, v_report.snapshot),
      'reason', left(v_response, 300),
      'restored', v_restored
    )
  );

  insert into public.admin_audit_events (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_admin,
    case when p_accept then 'report_appeal_accepted' else 'report_appeal_rejected' end,
    'report',
    v_report.id,
    jsonb_build_object(
      'appeal_id', p_appeal,
      'reports', to_jsonb(v_ids),
      'target_type', v_report.target_type,
      'target_label', v_report.target_label,
      'appellant_id', v_appeal.appellant_id,
      'restored', v_restored,
      'response', v_response
    )
  );

  return query
  select case when p_accept then 'accepted' else 'rejected' end, v_restored, v_still_suspended;
end;
$$;

revoke execute on function public.my_reported_decisions() from public, anon;
revoke execute on function public.submit_report_appeal(bigint, text) from public, anon;
revoke execute on function public.admin_list_report_appeals(text, integer, integer, bigint) from public, anon;
revoke execute on function public.admin_decide_report_appeal(bigint, boolean, text) from public, anon;

grant execute on function public.my_reported_decisions() to authenticated;
grant execute on function public.submit_report_appeal(bigint, text) to authenticated;
grant execute on function public.admin_list_report_appeals(text, integer, integer, bigint) to authenticated;
grant execute on function public.admin_decide_report_appeal(bigint, boolean, text) to authenticated;
