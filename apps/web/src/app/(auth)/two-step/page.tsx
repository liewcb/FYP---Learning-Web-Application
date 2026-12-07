import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  confirmTwoStepSetupAction,
  signOutAction,
  startTwoStepSetupAction,
  verifyTwoStepAction,
} from "@/app/auth/actions";
import { createTwoStepController } from "@/lib/dependencies/server";
import { TwoStepPageView } from "@/views/auth/two-step-page.view";

export const metadata: Metadata = {
  title: "Two-step verification",
};

export default async function TwoStepRoute({ searchParams }: PageProps<"/two-step">) {
  const { next } = await searchParams;
  const controller = await createTwoStepController();
  const page = await controller.page(next);

  if (page.mode === "redirect") {
    redirect(page.to);
  }

  return (
    <TwoStepPageView
      page={page}
      verifyAction={verifyTwoStepAction}
      startSetupAction={startTwoStepSetupAction}
      confirmSetupAction={confirmTwoStepSetupAction}
      signOutAction={signOutAction}
    />
  );
}
