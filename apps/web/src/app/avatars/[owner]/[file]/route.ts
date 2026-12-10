import type { NextRequest } from "next/server";

import { createProfileController } from "@/lib/dependencies/server";

const browserCacheSeconds = 6 * 60 * 60;

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/avatars/[owner]/[file]">,
) {
  const { owner, file } = await context.params;
  const profiles = await createProfileController();
  const url = await profiles.avatarViewUrl(`${owner}/${file}`);

  if (!url) {
    return new Response("Picture not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  return new Response(null, {
    status: 307,
    headers: { Location: url, "Cache-Control": `private, max-age=${browserCacheSeconds}` },
  });
}
