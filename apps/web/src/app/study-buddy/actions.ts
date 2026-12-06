"use server";

import { revalidatePath } from "next/cache";

import {
  createProfileController,
  createStudyBuddyController,
} from "@/lib/dependencies/server";
import type { BuddySharedMaterials } from "@/models/peers/buddy-materials.model";
import {
  buddyVisibilityMessages,
  type BuddyVisibilityState,
} from "@/models/peers/buddy-visibility.model";
import {
  isStudyBuddyActionIntent,
  type StudyBuddyActionState,
} from "@/models/peers/study-buddy.model";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

export async function studyBuddyAction(
  _previous: StudyBuddyActionState,
  formData: FormData,
): Promise<StudyBuddyActionState> {
  const intent = field(formData, "intent");

  if (!isStudyBuddyActionIntent(intent)) {
    return { error: "Unknown action." };
  }

  // Server Actions are public entry points, so authentication is checked here.
  const profiles = await createProfileController();
  const viewer = await profiles.currentViewer();

  if (!viewer) {
    return { error: "Your session expired. Sign in and try again." };
  }

  if (viewer.role !== "student") {
    return { error: "Only student accounts can add study buddies." };
  }

  const buddies = await createStudyBuddyController();
  const state = await buddies.act(intent, field(formData, "studentId"));

  revalidatePath("/study-buddy");

  return state;
}

export async function setBuddyVisibilityAction(visible: boolean): Promise<BuddyVisibilityState> {
  if (typeof visible !== "boolean") {
    return { error: buddyVisibilityMessages.failed };
  }

  const profiles = await createProfileController();
  const viewer = await profiles.currentViewer();

  if (!viewer) {
    return { error: buddyVisibilityMessages.signedOut };
  }

  if (viewer.role !== "student") {
    return { error: buddyVisibilityMessages.studentsOnly };
  }

  const buddies = await createStudyBuddyController();
  const state = await buddies.setVisibility(viewer.id, visible);

  if (!state.error) {
    revalidatePath("/study-buddy");
    revalidatePath("/profile");
  }

  return state;
}

/** A student's published Library materials, for their study-buddy profile. */
export async function loadBuddyMaterialsAction(studentId: string): Promise<BuddySharedMaterials> {
  if (typeof studentId !== "string") {
    return { status: "failed" };
  }

  const profiles = await createProfileController();
  const viewer = await profiles.currentViewer();

  if (!viewer || viewer.role !== "student") {
    return { status: "failed" };
  }

  return (await createStudyBuddyController()).sharedMaterials(studentId);
}
