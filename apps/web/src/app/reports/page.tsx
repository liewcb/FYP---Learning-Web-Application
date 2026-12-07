import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { signOutAction } from "@/app/auth/actions";
import { submitReportAppealAction } from "@/app/reports/actions";
import {
  createProfileController,
  createReportController,
} from "@/lib/dependencies/server";
import { adminBasePath } from "@/models/admin/admin.model";
import { authRoutes } from "@/models/auth/auth-routes";
import {
  parseMyReportsTab,
  type MyReport,
  type ReportedDecision,
} from "@/models/reports/report.model";
import { MyReportsPageView } from "@/views/reports/my-reports-page.view";

export const metadata: Metadata = {
  title: "My reports",
};

export default async function MyReportsPage({ searchParams }: PageProps<"/reports">) {
  const viewer = await (await createProfileController()).currentViewer();

  if (!viewer) {
    redirect(authRoutes.signIn);
  }

  if (viewer.role === "admin") {
    redirect(adminBasePath);
  }

  const tab = parseMyReportsTab((await searchParams).tab);
  const controller = await createReportController();
  const [sent, aboutMe] = await Promise.allSettled([controller.listMine(), controller.listAboutMe()]);

  if (sent.status === "rejected") console.error("Loading reports failed.", sent.reason);
  if (aboutMe.status === "rejected") console.error("Loading decisions about the student failed.", aboutMe.reason);

  const reports: MyReport[] = sent.status === "fulfilled" ? sent.value : [];
  const decisions: ReportedDecision[] = aboutMe.status === "fulfilled" ? aboutMe.value : [];

  return (
    <MyReportsPageView
      viewer={viewer}
      tab={tab}
      reports={reports}
      decisions={decisions}
      loadError={
        tab === "sent"
          ? sent.status === "rejected" ? "Your reports could not be loaded. Please try again." : null
          : aboutMe.status === "rejected" ? "These decisions could not be loaded. Please try again." : null
      }
      appealAction={submitReportAppealAction}
      signOutAction={signOutAction}
    />
  );
}
