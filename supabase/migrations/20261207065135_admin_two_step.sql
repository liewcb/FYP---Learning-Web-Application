-- Administrators sign in with a password and then a 6-digit code from an
-- authenticator app (Supabase Auth TOTP). Only a session that passed the code
-- step carries aal = 'aal2' in its token. The app sends administrators to
-- /two-step before the admin area; these checks make sure that someone with
-- only the password cannot skip that page and use the Data API directly.

-- Every admin_* function starts with private.require_admin().
create or replace function private.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or not private.is_admin(v_user) then
    raise exception 'administrator access required' using errcode = '42501';
  end if;

  if coalesce((select auth.jwt()) ->> 'aal', 'aal1') <> 'aal2' then
    raise exception 'two-step verification required' using errcode = '42501';
  end if;

  return v_user;
end;
$$;

revoke execute on function private.require_admin() from public, anon, authenticated;

-- The table policies that give administrators extra rows. Students' own
-- branches are unchanged.
alter policy library_materials_read
on public.library_materials
using (
  (
    status = 'published'
    and visibility_scope = 'authenticated'
  )
  or submitted_by = (select auth.uid())
  or (
    (select auth.jwt()) ->> 'aal' = 'aal2'
    and exists (
      select 1
      from public.profiles profile
      where profile.id = (select auth.uid())
        and profile.role = 'admin'
    )
  )
);

alter policy library_materials_admin_update
on public.library_materials
using (
  (select auth.jwt()) ->> 'aal' = 'aal2'
  and exists (
    select 1
    from public.profiles profile
    where profile.id = (select auth.uid())
      and profile.role = 'admin'
  )
)
with check (
  (select auth.jwt()) ->> 'aal' = 'aal2'
  and exists (
    select 1
    from public.profiles profile
    where profile.id = (select auth.uid())
      and profile.role = 'admin'
  )
);

alter policy library_material_events_read
on public.library_material_events
using (
  exists (
    select 1
    from public.library_materials material
    where material.id = library_material_events.material_id
      and (
        material.submitted_by = (select auth.uid())
        or (
          (select auth.jwt()) ->> 'aal' = 'aal2'
          and exists (
            select 1
            from public.profiles profile
            where profile.id = (select auth.uid())
              and profile.role = 'admin'
          )
        )
      )
  )
);

alter policy admin_audit_events_admin_read
on public.admin_audit_events
using (
  (select auth.jwt()) ->> 'aal' = 'aal2'
  and exists (
    select 1
    from public.profiles profile
    where profile.id = (select auth.uid())
      and profile.role = 'admin'
  )
);
