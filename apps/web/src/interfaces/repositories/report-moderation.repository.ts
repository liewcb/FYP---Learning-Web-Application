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

export interface ReportModerationRepository {
  list(
    filters: { readonly status: ReportReviewStatus; readonly targetType: ReportTargetType | "all" },
    limit: number,
    offset: number,
  ): Promise<{ readonly reports: AdminReportSummary[]; readonly total: number }>;
  find(reportId: number): Promise<AdminReportDetail | null>;
  resolve(input: {
    readonly reportId: number;
    readonly decision: ReportDecision;
    readonly reporterMessage: string | null;
    readonly note: string | null;
  }): Promise<{
    readonly outcome: ResolveOutcome;
    readonly closedReports: number;
    readonly removedPath: string | null;
  }>;
  listAppeals(
    status: "pending" | "decided" | "all",
    limit: number,
    offset: number,
  ): Promise<{ readonly appeals: AdminReportAppeal[]; readonly total: number }>;
  findAppeal(appealId: number): Promise<AdminReportAppeal | null>;
  decideAppeal(input: {
    readonly appealId: number;
    readonly accept: boolean;
    readonly response: string | null;
  }): Promise<{
    readonly outcome: AppealDecisionOutcome;
    readonly restored: boolean;
    readonly stillSuspended: boolean;
  }>;
}
