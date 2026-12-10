alter table public.profiles drop constraint profiles_avatar_path_check;

alter table public.profiles
  add constraint profiles_avatar_path_check check (
    avatar_path is null
    or avatar_path ~ ('^' || id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg|png)$')
    or avatar_path ~ '^preset:[a-z0-9-]{1,64}$'
  );
