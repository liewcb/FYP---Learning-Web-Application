-- Preset avatars. Besides uploading a picture, a student can pick one of the
-- Athenix avatars in apps/web/public/avatar-presets. A preset is not copied
-- into Storage: avatar_path holds "preset:<id>" and the app shows the static
-- file. The app only shows ids it knows, so this check only keeps the value
-- to a safe shape, and new presets need no migration.

alter table public.profiles drop constraint profiles_avatar_path_check;

alter table public.profiles
  add constraint profiles_avatar_path_check check (
    avatar_path is null
    or avatar_path ~ ('^' || id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg|png)$')
    or avatar_path ~ '^preset:[a-z0-9-]{1,64}$'
  );
