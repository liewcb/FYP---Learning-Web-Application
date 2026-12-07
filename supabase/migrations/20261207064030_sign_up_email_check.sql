-- Lets the first step of sign-up say that an email address already has an
-- account, instead of finding out only after "Create account". Email
-- addresses are private, so unlike is_username_available this is not granted
-- to anon: only the server (service_role, via the secret key) may call it,
-- and the browser reaches it through a server action.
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
