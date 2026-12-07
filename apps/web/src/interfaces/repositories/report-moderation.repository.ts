import type {
  AdminReportAppeal,
  AdminReportDetail,
  AdminReportSummary,
  AppealDecisionOutcome,
  ReportDecision,
  ReportReviewStatus,
  ReportTargetType,
  ResolveOutcome,
} from "@/models/reports/report.model";

/** Every student's reports, for administrators. */
export interface ReportModerationRepository {
  list(
    filters: { readonly status: ReportReviewStatus; readonly targetType: ReportTargetType | "all" },
    limit: number,
    offset: number,
  ): Promise<{ readonly reports: AdminReportSummary[]; readonly total: number }>;
  find(reportId: number): Promise<AdminReportDetail | null>;
  /** Records the decision, closes the related reports and notifies the reporters. */
  resolve(input: {
    readonly reportId: number;
    readonly decision: ReportDecision;
    readonly reporterMessage: string | null;
    readonly note: string | null;
  }): Promise<{
    readonly outcome: ResolveOutcome;
    readonly closedReports: number;
    /** A removed chat attachment whose file should be deleted. */
    readonly removedPath: string | null;
  }>;
  /** Appeals against decisions; pending ones first. */
  listAppeals(
    status: "pending" | "decided" | "all",
    limit: number,
    offset: number,
  ): Promise<{ readonly appeals: AdminReportAppeal[]; readonly total: number }>;
  findAppeal(appealId: number): Promise<AdminReportAppeal | null>;
  /**
   * Accepting reverses the decision and restores removed posts, comments and
   * materials; the student is notified either way.
   */
  decideAppeal(input: {
    readonly appealId: number;
    readonly accept: boolean;
    readonly response: string | null;
  }): Promise<{
    readonly outcome: AppealDecisionOutcome;
    readonly restored: boolean;
    /** The account is still suspended: lifting that is done in User management. */
    readonly stillSuspended: boolean;
  }>;
}
