import Link from "next/link";

import {
  adminReportReviewPath,
  appealRestoreNote,
  reportPersonLabel,
  reportReasonLabel,
  reportReviewHref,
  reportReviewStatusLabels,
  reportReviewTabs,
  reportStatusLabels,
  reportTargetCodes,
  reportTargetLabels,
  reportTargetTypes,
  resolutionSummaries,
  upheldResolutionLabels,
  type AdminReportAppeal,
  type AdminReportDetail,
  type AppealStatus,
  type ReportContextMessage,
  type ReportEvidence,
  type ReportReviewModel,
  type ReportStatus,
} from "@/models/reports/report.model";
import { AdminPagination } from "@/views/admin/admin-pagination.view";
import { excerpt, formatAdminDateTime } from "@/views/admin/admin-display";
import { AppealDecisionForm } from "@/views/admin/appeal-decision-form.view";
import {
  ReportDecisionForm,
  type ReportDecisionAction,
} from "@/views/admin/report-decision-form.view";
import { ReportReviewDialog } from "@/views/admin/report-review-dialog.view";

interface AdminReportReviewViewProps {
  readonly model: ReportReviewModel;
  readonly decideAction: ReportDecisionAction;
  readonly decideAppealAction: ReportDecisionAction;
}

const statusChip: Record<ReportStatus, string> = {
  pending: "processing",
  actioned: "failed",
  dismissed: "ready",
  overturned: "ready",
};

const appealChip: Record<AppealStatus, string> = {
  pending: "processing",
  accepted: "ready",
  rejected: "failed",
};

const appealLabels: Record<AppealStatus, string> = {
  pending: "Waiting",
  accepted: "Accepted",
  rejected: "Rejected",
};

/** Words for where the reported thing stands now. */
const currentStateLabels: Record<string, string> = {
  active: "Account active",
  suspended: "Account suspended",
  visible: "Still visible in the chat",
  removed: "Removed",
  published: "Published",
  hidden: "Hidden by a moderator",
  deleted: "Removed",
  archived: "Archived",
  pending_review: "Waiting for library review",
  rejected: "Rejected",
  draft: "Draft",
};

function ContextMessages({ messages }: { readonly messages: readonly ReportContextMessage[] }) {
  if (messages.length === 0) {
    return null;
  }

  return (
    <ol className="report-context" aria-label="Earlier messages">
      {messages.map((message, index) => (
        <li key={`${message.sentAt}-${index}`}>
          <strong>{message.senderName}</strong>{" "}
          <time dateTime={message.sentAt}>{formatAdminDateTime(message.sentAt)}</time>
          <p className={message.deleted ? "report-context-deleted" : undefined}>
            {message.deleted ? "Deleted message" : message.body || message.attachmentName || "Attachment"}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Evidence({ evidence }: { readonly evidence: ReportEvidence }) {
  switch (evidence.kind) {
    case "user":
      return (
        <>
          <dl className="report-facts">
            <div><dt>Name</dt><dd>{evidence.fullName}{evidence.username ? ` (@${evidence.username})` : ""}</dd></div>
            <div><dt>Course</dt><dd>{[evidence.academicMajor, evidence.yearOfStudy ? `Year ${evidence.yearOfStudy}` : null].filter(Boolean).join(" · ") || "—"}</dd></div>
            <div><dt>Interests</dt><dd>{evidence.interests.join(", ") || "—"}</dd></div>
          </dl>
          <blockquote className="admin-quoted-post">{evidence.bio || "No bio."}</blockquote>
          {evidence.context.length > 0 ? (
            <>
              <h4>Recent messages in their chat with the reporter</h4>
              <ContextMessages messages={evidence.context} />
            </>
          ) : null}
        </>
      );
    case "chat_message":
      return (
        <>
          <p className="lib-review-meta">
            {evidence.chatLabel}
            {evidence.sentAt ? ` · sent ${formatAdminDateTime(evidence.sentAt)}` : ""}
          </p>
          {evidence.context.length > 0 ? (
            <>
              <h4>Messages before it</h4>
              <ContextMessages messages={evidence.context} />
            </>
          ) : null}
          <h4>Reported message</h4>
          <blockquote className="admin-quoted-post">
            {evidence.body || (evidence.attachmentName ? `Attachment: ${evidence.attachmentName}` : "No text")}
          </blockquote>
        </>
      );
    case "forum_thread":
      return (
        <>
          <h4>{evidence.title}</h4>
          <blockquote className="admin-quoted-post">{excerpt(evidence.content, 1200)}</blockquote>
        </>
      );
    case "forum_comment":
      return (
        <>
          <p className="lib-review-meta">On “{evidence.threadTitle}”</p>
          <blockquote className="admin-quoted-post">{excerpt(evidence.content, 1200)}</blockquote>
        </>
      );
    case "library_material":
      return (
        <>
          <h4>{evidence.title}</h4>
          {evidence.subject ? <p className="lib-review-meta">{evidence.subject}</p> : null}
          <blockquote className="admin-quoted-post">{excerpt(evidence.description, 1200) || "No description."}</blockquote>
        </>
      );
  }
}

function ReportDetail({
  report,
  model,
  decideAction,
}: {
  readonly report: AdminReportDetail;
  readonly model: ReportReviewModel;
  readonly decideAction: ReportDecisionAction;
}) {
  const openOthers = report.otherReports.filter((other) => other.status === "pending").length;

  return (
    <div className="report-detail">
      <header className="report-detail-top">
        <p className="section-kicker">{reportTargetLabels[report.targetType]} · report #{report.id}</p>
        <h2 id="report-detail-title">{report.targetLabel}</h2>
      </header>

      <dl className="report-facts">
        <div><dt>Reason</dt><dd>{reportReasonLabel(report.reason)}</dd></div>
        <div>
          <dt>Reported by</dt>
          <dd>
            {report.reporter ? reportPersonLabel(report.reporter) : "A deleted account"} ·{" "}
            {formatAdminDateTime(report.createdAt)}
          </dd>
        </div>
        <div>
          <dt>{report.targetType === "user" ? "Student" : "Author"}</dt>
          <dd>
            {report.reportedUser
              ? `${reportPersonLabel(report.reportedUser)} · ${report.reportedUser.accountStatus === "suspended" ? "suspended" : "active"}`
              : "A deleted account"}
          </dd>
        </div>
        <div>
          <dt>Now</dt>
          <dd>{report.current.exists ? currentStateLabels[report.current.state ?? ""] ?? report.current.state : "Deleted"}</dd>
        </div>
      </dl>

      {report.details ? <p className="admin-report-reason"><strong>Reporter’s words:</strong> {report.details}</p> : null}

      <div className="report-evidence">
        <h3>What was reported</h3>
        <p className="report-evidence-note">As it was when the report was sent.</p>
        <Evidence evidence={report.evidence} />
      </div>

      {report.otherReports.length > 0 ? (
        <div className="report-others">
          <h3>Other reports about this ({report.otherReports.length})</h3>
          <ul>
            {report.otherReports.map((other) => (
              <li key={other.id}>
                <span className={`status-chip ${statusChip[other.status]}`}>{reportStatusLabels[other.status]}</span>{" "}
                {reportReasonLabel(other.reason)} · {other.reporterName} · {formatAdminDateTime(other.createdAt)}
                {other.details ? <p>“{other.details}”</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {report.status === "pending" ? (
        <ReportDecisionForm
          key={report.id}
          reportId={report.id}
          decisions={model.decisions}
          reportedName={report.reportedUser?.name ?? null}
          openReports={openOthers + 1}
          action={decideAction}
        />
      ) : (
        <div className="report-decided">
          <h3>Decision</h3>
          <p>
            <span className={`status-chip ${statusChip[report.status]}`}>{reportStatusLabels[report.status]}</span>{" "}
            by {report.reviewerName ?? "an administrator"} · {formatAdminDateTime(report.reviewedAt)}
          </p>
          {report.resolution ? <p>Reporter was told: “{resolutionSummaries[report.resolution]}”</p> : null}
          {report.moderatorMessage ? <p>Message: “{report.moderatorMessage}”</p> : null}
          {report.internalNote ? <p>Reason (internal): {report.internalNote}</p> : null}
          <p>Each reporter was notified.</p>
        </div>
      )}
    </div>
  );
}

function AppealDetail({
  appeal,
  model,
  decideAppealAction,
}: {
  readonly appeal: AdminReportAppeal;
  readonly model: ReportReviewModel;
  readonly decideAppealAction: ReportDecisionAction;
}) {
  const suspended = appeal.appellant.accountStatus === "suspended";
  const originalHref = reportReviewHref(model.filters, {
    status: "all",
    targetType: "all",
    page: 1,
    appealId: null,
    reportId: appeal.reportId,
  });

  return (
    <div className="report-detail">
      <header className="report-detail-top">
        <p className="section-kicker">{reportTargetLabels[appeal.targetType]} · appeal #{appeal.id}</p>
        <h2 id="report-detail-title">{appeal.targetLabel}</h2>
      </header>

      <dl className="report-facts">
        <div>
          <dt>Student</dt>
          <dd>
            {reportPersonLabel(appeal.appellant)} · {suspended ? "suspended" : "active"}
          </dd>
        </div>
        <div>
          <dt>Reported for</dt>
          <dd>
            {appeal.reasons.map(reportReasonLabel).join(", ") || "—"}
            {appeal.reportCount > 1 ? ` (${appeal.reportCount} reports)` : ""}
          </dd>
        </div>
        <div>
          <dt>Decision</dt>
          <dd>
            {upheldResolutionLabels[appeal.resolution]} by {appeal.decidedByName ?? "an administrator"} ·{" "}
            {formatAdminDateTime(appeal.decidedAtOriginal)}
          </dd>
        </div>
        <div>
          <dt>Appealed</dt>
          <dd>{formatAdminDateTime(appeal.createdAt)}</dd>
        </div>
      </dl>

      {appeal.decisionNote ? (
        <p className="admin-report-reason">
          <strong>Reason for the decision (internal):</strong> {appeal.decisionNote}
        </p>
      ) : null}

      <div className="report-evidence">
        <h3>What was reported</h3>
        {appeal.excerpt ? (
          <blockquote className="admin-quoted-post">{appeal.excerpt}</blockquote>
        ) : (
          <p className="report-evidence-note">Their profile.</p>
        )}
        <Link className="report-original-link" href={originalHref} scroll={false}>
          Open the original report and evidence
        </Link>
      </div>

      <div className="report-evidence">
        <h3>The student’s statement</h3>
        <blockquote className="admin-quoted-post report-appeal-statement">{appeal.statement}</blockquote>
      </div>

      {appeal.status === "pending" ? (
        <AppealDecisionForm
          key={appeal.id}
          appealId={appeal.id}
          restoreNote={appealRestoreNote(appeal)}
          suspendedName={suspended ? appeal.appellant.name : null}
          action={decideAppealAction}
        />
      ) : (
        <div className="report-decided">
          <h3>Appeal decision</h3>
          <p>
            <span className={`status-chip ${appealChip[appeal.status]}`}>{appealLabels[appeal.status]}</span>{" "}
            by {appeal.reviewerName ?? "an administrator"} · {formatAdminDateTime(appeal.decidedAt)}
          </p>
          {appeal.response ? <p>Reply to the student: “{appeal.response}”</p> : null}
          {appeal.status === "accepted" ? <p>The decision was reversed. The student was notified.</p> : <p>The student was notified.</p>}
        </div>
      )}
    </div>
  );
}

function AppealQueue({ model }: { readonly model: ReportReviewModel }) {
  const { filters } = model;

  if (model.appeals.length === 0) {
    return (
      <div className="admin-empty">
        <p>No appeals yet. Students can appeal a decision about their profile or content once, from My reports.</p>
      </div>
    );
  }

  return (
    <ul className="lib-review-list">
      {model.appeals.map((appeal) => (
        <li
          className={appeal.id === filters.appealId ? "lib-review-card report-card selected" : "lib-review-card report-card"}
          key={appeal.id}
        >
          <div className="lib-card-top">
            <span className="document-type" title={reportTargetLabels[appeal.targetType]} aria-hidden="true">
              {reportTargetCodes[appeal.targetType]}
            </span>
            <div className="lib-card-title">
              <strong>{appeal.targetLabel}</strong>
              <small>
                Appeal by {appeal.appellant.name} · {formatAdminDateTime(appeal.createdAt)} ·{" "}
                {upheldResolutionLabels[appeal.resolution]}
              </small>
            </div>
            <span className={`status-chip ${appealChip[appeal.status]}`}>{appealLabels[appeal.status]}</span>
          </div>
          <p className="admin-report-reason">“{excerpt(appeal.statement, 160)}”</p>
          <Link
            className="button button-outline report-open"
            href={reportReviewHref(filters, { appealId: appeal.id })}
            scroll={false}
          >
            {appeal.status === "pending" ? "Review appeal" : "View decision"}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AdminReportReviewView({ model, decideAction, decideAppealAction }: AdminReportReviewViewProps) {
  const { filters } = model;
  const appealsTab = filters.status === "appeals";

  return (
    <>
      <section className="admin-heading">
        <p className="section-kicker">Administration</p>
        <h1>Report review</h1>
        <p>
          Reports from students about profiles, chat messages, forum posts and library
          materials. A decision closes every open report about the same thing and notifies each
          reporter. Removed content is kept in the report as evidence. The student can appeal a
          decision once; accepting the appeal reverses it.
        </p>
      </section>

      <nav className="page-tabs" aria-label="Report status">
        {reportReviewTabs.map((status) => (
          <Link
            key={status}
            className={status === filters.status ? "page-tab active" : "page-tab"}
            href={reportReviewHref(filters, { status, page: 1, reportId: null, appealId: null })}
            aria-current={status === filters.status ? "page" : undefined}
          >
            {reportReviewStatusLabels[status]}
            {status === "pending" ? <span className="page-tab-count">{model.openCount}</span> : null}
            {status === "appeals" && model.pendingAppeals > 0 ? (
              <span className="page-tab-count" title={`${model.pendingAppeals} waiting`}>{model.pendingAppeals}</span>
            ) : null}
          </Link>
        ))}
      </nav>

      {appealsTab ? null : (
      <form className="admin-toolbar" action={adminReportReviewPath} method="get">
        {filters.status !== "pending" ? <input type="hidden" name="status" value={filters.status} /> : null}
        <label className="visually-hidden" htmlFor="report-type">What was reported</label>
        <select id="report-type" name="type" defaultValue={filters.targetType}>
          <option value="all">Everything</option>
          {reportTargetTypes.map((type) => (
            <option key={type} value={type}>{reportTargetLabels[type]}</option>
          ))}
        </select>
        <button className="button button-dark" type="submit">Apply</button>
      </form>
      )}

      <div className="report-review-queue">
        {appealsTab ? (
          <AppealQueue model={model} />
        ) : model.reports.length > 0 ? (
          <ul className="lib-review-list">
            {model.reports.map((report) => (
              <li
                className={report.id === filters.reportId ? "lib-review-card report-card selected" : "lib-review-card report-card"}
                key={report.id}
              >
                <div className="lib-card-top">
                  <span className="document-type" title={reportTargetLabels[report.targetType]} aria-hidden="true">
                    {reportTargetCodes[report.targetType]}
                  </span>
                  <div className="lib-card-title">
                    <strong>{report.targetLabel}</strong>
                    <small>
                      {reportReasonLabel(report.reason)} · by {report.reporterName} · {formatAdminDateTime(report.createdAt)}
                      {report.status === "pending" && report.openReportsOnTarget > 1
                        ? ` · ${report.openReportsOnTarget} open reports`
                        : ""}
                    </small>
                  </div>
                  <span className={`status-chip ${statusChip[report.status]}`}>
                    {reportStatusLabels[report.status]}
                  </span>
                </div>
                {report.details ? <p className="admin-report-reason">“{excerpt(report.details, 160)}”</p> : null}
                <Link
                  className="button button-outline report-open"
                  href={reportReviewHref(filters, { reportId: report.id })}
                  scroll={false}
                >
                  {report.status === "pending" ? "Review" : "View decision"}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="admin-empty">
            <p>
              {filters.status === "pending"
                ? "No reports are waiting. Students can report profiles, messages, posts and materials."
                : "No reports match this filter."}
            </p>
          </div>
        )}

        <AdminPagination
          page={filters.page}
          pageCount={model.pageCount}
          hrefFor={(page) => reportReviewHref(filters, { page, reportId: null, appealId: null })}
        />
      </div>

      {filters.appealId !== null && filters.reportId === null ? (
        <ReportReviewDialog
          key={`appeal-${filters.appealId}`}
          closeHref={reportReviewHref(filters, { appealId: null })}
          labelledBy="report-detail-title"
        >
          {model.selectedAppeal ? (
            <AppealDetail appeal={model.selectedAppeal} model={model} decideAppealAction={decideAppealAction} />
          ) : (
            <div className="report-detail">
              <h2 id="report-detail-title">Appeal not found</h2>
              <p>It may have been deleted with the student’s account.</p>
            </div>
          )}
        </ReportReviewDialog>
      ) : null}

      {filters.reportId !== null ? (
        // Keyed by report, so switching reports opens a fresh window.
        <ReportReviewDialog
          key={filters.reportId}
          closeHref={reportReviewHref(filters, { reportId: null })}
          labelledBy="report-detail-title"
        >
          {model.selected ? (
            <ReportDetail report={model.selected} model={model} decideAction={decideAction} />
          ) : (
            <div className="report-detail">
              <h2 id="report-detail-title">Report not found</h2>
              <p>It may have been deleted with the account that sent it.</p>
            </div>
          )}
        </ReportReviewDialog>
      ) : null}
    </>
  );
}
