import type { SupabaseClient } from "@supabase/supabase-js";

import { avatarHref } from "@/models/profile/avatar.model";

export async function loadAvatarUrls(
  supabase: SupabaseClient,
  ids: readonly (string | null | undefined)[],
): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))];

  if (unique.length === 0) {
    return new Map();
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, avatar_path")
    .in("id", unique)
    .not("avatar_path", "is", null);

  if (error) {
    console.error("Loading profile pictures failed.", error);
    return new Map();
  }

  const urls = new Map<string, string>();

  for (const row of data as { id: string; avatar_path: string | null }[]) {
    const url = avatarHref(row.avatar_path);

    if (url) {
      urls.set(row.id, url);
    }
  }

  return urls;
}
