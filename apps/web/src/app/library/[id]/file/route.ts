import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import {
  createLibraryController,
  createProfileController,
} from "@/lib/dependencies/server";
import { authRoutes } from "@/models/auth/auth-routes";
import { parseLibraryId } from "@/models/library/library.model";

/**
 * Opens a library file for the in-page preview. Like /download, but the link
 * it redirects to shows the file instead of saving it, and it is not counted
 * as a download.
 */
export async function GET(
  _request: NextRequest,
  context: RouteContext<"/library/[id]/file">,
) {
  const profiles = await createProfileController();

  if (!(await profiles.currentViewer())) {
    redirect(authRoutes.signIn);
  }

  const { id } = await context.params;
  const materialId = parseLibraryId(id);

  if (materialId === null) {
    return new Response("Material not found.", { status: 404 });
  }

  const url = await (await createLibraryController()).viewUrl(materialId);

  if (!url) {
    return new Response("Material not found.", { status: 404 });
  }

  redirect(url);
}
