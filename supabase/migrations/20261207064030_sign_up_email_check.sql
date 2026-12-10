create or replace function public.is_email_available(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from auth.users u
    where lower(u.email) = lower(btrim(p_email))
  );
$$;

revoke execute on function public.is_email_available(text) from public, anon, authenticated;
grant execute on function public.is_email_available(text) to service_role;
