import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  confirmTwoStepSetupAction,
  startTwoStepSetupAction,
} from "@/app/auth/actions";
import {
  chooseAvatarPresetAction,
  removeAvatarAction,
  updateProfileAction,
  uploadAvatarAction,
} from "@/app/profile/actions";
import {
  createAdminController,
  createProfileController,
  createTwoStepController,
} from "@/lib/dependencies/server";
import { authRoutes } from "@/models/auth/auth-routes";
import { TwoStepSettings } from "@/views/admin/two-step-settings.view";
import { ProfileView } from "@/views/profile/profile.view";

export const metadata: Metadata = {
  title: "My profile · Admin",
};

export default async function AdminProfilePage() {
  const admin = await createAdminController();
  const access = await admin.access();

  if (access.status === "denied") {
    redirect(access.redirectTo);
  }

  const profiles = await createProfileController();
  const twoStep = await createTwoStepController();
  const [model, twoStepStatus] = await Promise.all([profiles.page(), twoStep.status()]);

  if (!model) {
    redirect(authRoutes.signIn);
  }

  return (
    <ProfileView
      model={model}
      updateAction={updateProfileAction}
      uploadAvatarAction={uploadAvatarAction}
      removeAvatarAction={removeAvatarAction}
      presetAvatarAction={chooseAvatarPresetAction}
      security={
        <TwoStepSettings
          status={twoStepStatus}
          startAction={startTwoStepSetupAction}
          confirmAction={confirmTwoStepSetupAction}
        />
      }
    />
  );
}
