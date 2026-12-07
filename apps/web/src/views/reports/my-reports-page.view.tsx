import Link from "next/link";

import { createStudentNavigation } from "@/models/home/home.model";
import type { Viewer } from "@/models/profile/profile.model";
import {
  appealStatusLabels,
  canAppeal,
  myReportsHref,
  reportReasonLabel,
  reportStatusLabels,
  reportTargetLabels,
  resolutionSummaries,
  upheldSummaries,
  type MyReport,
  type MyReportsTab,
  type ReportedDecision,
} from "@/models/reports/report.model";
import { ReportAppealForm, type ReportAppealAction } from "@/views/reports/report-appeal-form.view";
import { StudentTopbar } from "@/views/student/student-topbar.view";

const dateFormatter = new Intl.DateTimeFormat("en-MY", {
  timeZone: "Asia/Kuala_Lumpur",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function DateTime({ value }: { readonly value: string }) {
  return <time dateTime={value}>{dateFormatter.format(new Date(value))}</time>;
}

interface MyReportsPageViewProps {
  readonly viewer: Viewer;
  readonly tab: MyReportsTab;
  readonly reports: readonly MyReport[];
  readonly decisions: readonly ReportedDecision[];
  readonly loadError: string | null;
  readonly appealAction: ReportAppealAction;
  readonly signOutAction: () => Promise<void>;
}

function SentReport({ report }: { readonly report: MyReport }) {
  return (
    <li className="module-card my-report">
      <div className="my-report-top">
        <div>
          <p className="my-report-type">{reportTargetLabels[report.targetType]}</p>
          <h2>{report.targetLabel}</h2>
        </div>
        <span className={`status-chip report-${report.status}`}>
          {reportStatusLabels[report.status]}
        </span>
      </div>

      <dl className="my-report-facts">
        <div>
          <dt>Reason</dt>
          <dd>{reportReasonLabel(report.reason)}</dd>
        </div>
        <div>
          <dt>Sent</dt>
          <dd><DateTime value={report.createdAt} /></dd>
        </div>
        {report.reviewedAt ? (
          <div>
            <dt>Decided</dt>
            <dd><DateTime value={report.reviewedAt} /></dd>
          </div>
        ) : null}
      </dl>

      {report.details ? <p className="my-report-details">“{report.details}”</p> : null}

      {report.resolution ? (
        <div className="my-report-outcome">
          <p>{resolutionSummaries[report.resolution]}</p>
          {report.status === "overturned" ? (
            <p>The student appealed, and an administrator reversed the decision.</p>
          ) : null}
          {report.moderatorMessage ? (
            <p>
              <strong>Moderator:</strong> {report.moderatorMessage}
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function DecisionAboutMe({
  decision,
  appealAction,
}: {
  readonly decision: ReportedDecision;
  readonly appealAction: ReportAppealAction;
}) {
  const { appeal } = decision;

  return (
    <li className="module-card my-report reported-decision">
      <div className="my-report-top">
        <div>
          <p className="my-report-type">Your {reportTargetLabels[decision.targetType].toLowerCase()}</p>
          <h2>{decision.excerpt ? `“${decision.excerpt}”` : "Your profile"}</h2>
        </div>
        <span className={`status-chip ${decision.overturned ? "report-overturned" : "report-upheld"}`}>
          {decision.overturned ? reportStatusLabels.overturned : "Report upheld"}
        </span>
      </div>

      <dl className="my-report-facts">
        <div>
          <dt>Reported for</dt>
          <dd>{decision.reasons.map(reportReasonLabel).join(", ") || "—"}</dd>
        </div>
        <div>
          <dt>Decided</dt>
          <dd><DateTime value={decision.decidedAt} /></dd>
        </div>
      </dl>

      <div className="my-report-outcome">
        <p>{upheldSummaries[decision.resolution]}</p>
        {decision.overturned ? <p>This decision was reversed after your appeal.</p> : null}
      </div>

      {appeal ? (
        <div className={`report-appeal report-appeal-${appeal.status}`}>
          <p className="report-appeal-head">
            <strong>{appealStatusLabels[appeal.status]}</strong>
            <span>
              Sent <DateTime value={appeal.createdAt} />
              {appeal.decidedAt ? (
                <>
                  {" "}· decided <DateTime value={appeal.decidedAt} />
                </>
              ) : null}
            </span>
          </p>
          <blockquote className="report-appeal-statement" aria-label="Your statement">
            {appeal.statement}
          </blockquote>
          {appeal.response ? (
            <p>
              <strong>Administrator:</strong> {appeal.response}
            </p>
          ) : null}
          {appeal.status === "pending" ? (
            <p className="report-appeal-wait">You will be notified when an administrator decides.</p>
          ) : null}
        </div>
      ) : canAppeal(decision) ? (
        <ReportAppealForm reportId={decision.reportId} action={appealAction} />
      ) : null}
    </li>
  );
}

/** The student's reports and what moderators decided, and upheld reports about them. */
export function MyReportsPageView({
  viewer,
  tab,
  reports,
  decisions,
  loadError,
  appealAction,
  signOutAction,
}: MyReportsPageViewProps) {
  const open = reports.filter((report) => report.status === "pending").length;
  const appealable = decisions.filter(canAppeal).length;
  const waiting = decisions.filter((decision) => decision.appeal?.status === "pending").length;

  return (
    <main className="student-app">
      <StudentTopbar
        navigation={createStudentNavigation()}
        displayName={viewer.displayName}
        initials={viewer.initials}
        avatarUrl={viewer.avatarUrl}
        signOutAction={signOutAction}
      />

      <div className="app-shell module-page-content my-reports">
        <header className="my-reports-header">
          <h1>My reports</h1>
          <p>
            {tab === "sent"
              ? `Reports you sent and what moderators decided.${open > 0 ? ` ${open} under review.` : ""}`
              : `Reports about your profile or content that a moderator upheld. If you think a decision is wrong, you can appeal it once.${
                  waiting > 0 ? ` ${waiting} ${waiting === 1 ? "appeal" : "appeals"} under review.` : ""
                }`}
          </p>
        </header>

        <nav className="page-tabs" aria-label="My reports sections">
          <Link
            className={tab === "sent" ? "page-tab active" : "page-tab"}
            href={myReportsHref("sent")}
            aria-current={tab === "sent" ? "page" : undefined}
          >
            Reports I sent
            {reports.length > 0 ? <span className="page-tab-count">{reports.length}</span> : null}
          </Link>
          <Link
            className={tab === "about-me" ? "page-tab active" : "page-tab"}
            href={myReportsHref("about-me")}
            aria-current={tab === "about-me" ? "page" : undefined}
          >
            About me
            {appealable > 0 ? (
              <span className="page-tab-count" title={`${appealable} can be appealed`}>
                {appealable}
              </span>
            ) : null}
          </Link>
        </nav>

        {loadError ? (
          <p className="field-error" role="alert">
            {loadError}
          </p>
        ) : tab === "sent" ? (
          reports.length === 0 ? (
            <section className="module-card my-reports-empty">
              <h2>No reports yet</h2>
              <p>See something that breaks the rules? Use Report on it.</p>
            </section>
          ) : (
            <ol className="my-reports-list">
              {reports.map((report) => (
                <SentReport key={report.id} report={report} />
              ))}
            </ol>
          )
        ) : decisions.length === 0 ? (
          <section className="module-card my-reports-empty">
            <h2>Nothing to show</h2>
            <p>
              No reports about your profile or content have been upheld. If a moderator acts on a
              report about you, it appears here and you can appeal.
            </p>
          </section>
        ) : (
          <ol className="my-reports-list">
            {decisions.map((decision) => (
              <DecisionAboutMe key={decision.reportId} decision={decision} appealAction={appealAction} />
            ))}
          </ol>
        )}
      </div>
    </main>
  );
}
