import type { SupabaseClient } from "@supabase/supabase-js";

import type { ReportModerationRepository } from "@/interfaces/repositories/report-moderation.repository";
import {
  isReportTargetType,
  toAppealStatus,
  toReportResolution,
  toReportStatus,
  toUpheldResolution,
  type AdminReportAppeal,
  type AdminReportDetail,
  type AdminReportSummary,
  type AppealDecisionOutcome,
  type ReportContextMessage,
  type ReportDecision,
  type ReportEvidence,
  type ReportReviewStatus,
  type ReportTargetType,
  type ResolveOutcome,
} from "@/models/reports/report.model";

interface SummaryRow {
  id: number;
  target_type: string;
  target_label: string;
  reason: string;
  details: string | null;
  status: string;
  resolution: string | null;
  reporter_name: string | null;
  reported_name: string | null;
  reported_account_status: string | null;
  open_reports_on_target: number;
  reviewer_name: string | null;
  created_at: string;
  reviewed_at: string | null;
  total_count: number;
}

interface AppealRow {
  appeal_id: number;
  report_id: number;
  appeal_status: string;
  statement: string;
  admin_response: string | null;
  appealed_at: string;
  appeal_decided_at: string | null;
  appeal_reviewer_name: string | null;
  target_type: string;
  target_label: string;
  excerpt: string | null;
  reasons: string[] | null;
  report_count: number;
  report_status: string;
  resolution: string | null;
  decision_note: string | null;
  decided_at: string;
  decided_by_name: string | null;
  appellant_id: string;
  appellant_name: string | null;
  appellant_username: string | null;
  appellant_email: string | null;
  appellant_account_status: string | null;
  total_count: number;
}

const appealDecisionOutcomes = new Set<AppealDecisionOutcome>([
  "accepted",
  "rejected",
  "not_found",
  "already_decided",
  "response_required",
  "invalid",
]);

function toAppeal(row: AppealRow): AdminReportAppeal | null {
  const status = toAppealStatus(row.appeal_status);
  const resolution = toUpheldResolution(row.resolution);

  if (!isReportTargetType(row.target_type) || status === null || resolution === null) {
    return null;
  }

  return {
    id: row.appeal_id,
    reportId: row.report_id,
    status,
    statement: row.statement,
    response: row.admin_response,
    createdAt: row.appealed_at,
    decidedAt: row.appeal_decided_at,
    reviewerName: row.appeal_reviewer_name,
    targetType: row.target_type,
    targetLabel: row.target_label,
    excerpt: row.excerpt?.trim() || null,
    reasons: row.reasons ?? [],
    reportCount: Number(row.report_count),
    reportStatus: toReportStatus(row.report_status),
    resolution,
    decisionNote: row.decision_note,
    decidedAtOriginal: row.decided_at,
    decidedByName: row.decided_by_name,
    appellant: {
      id: row.appellant_id,
      name: row.appellant_name ?? "A student",
      username: row.appellant_username,
      email: row.appellant_email,
      accountStatus: row.appellant_account_status ?? "active",
    },
  };
}

type Json = Record<string, unknown>;

const resolveOutcomes = new Set<ResolveOutcome>([
  "resolved",
  "not_found",
  "already_resolved",
  "invalid",
  "not_applicable",
  "not_suspended",
  "reason_required",
]);

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function object(value: unknown): Json {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : {};
}

function context(value: unknown): ReportContextMessage[] {
  return (Array.isArray(value) ? value : []).map((item) => {
    const row = object(item);

    return {
      senderName: text(row.sender_name, "A student"),
      body: text(row.body),
      attachmentName: nullableText(row.attachment_name),
      sentAt: text(row.sent_at),
      deleted: row.deleted === true,
    };
  });
}

/** The snapshot taken when the report was sent, by what was reported. */
function evidence(type: ReportTargetType, snapshot: Json): ReportEvidence {
  switch (type) {
    case "user":
      return {
        kind: "user",
        fullName: text(snapshot.full_name, "A student"),
        username: nullableText(snapshot.username),
        bio: nullableText(snapshot.bio),
        academicMajor: nullableText(snapshot.academic_major),
        yearOfStudy: typeof snapshot.year_of_study === "number" ? snapshot.year_of_study : null,
        interests: Array.isArray(snapshot.interests) ? snapshot.interests.filter((i) => typeof i === "string") : [],
        context: context(snapshot.context),
      };
    case "chat_message":
      return {
        kind: "chat_message",
        senderName: text(snapshot.sender_name, "A student"),
        body: text(snapshot.body),
        attachmentName: nullableText(snapshot.attachment_name),
        sentAt: nullableText(snapshot.sent_at),
        chatLabel: snapshot.chat === "group" ? `Group chat "${text(snapshot.group_title, "Group")}"` : "Direct chat",
        context: context(snapshot.context),
      };
    case "forum_thread":
      return { kind: "forum_thread", title: text(snapshot.title), content: text(snapshot.content) };
    case "forum_comment":
      return {
        kind: "forum_comment",
        threadTitle: text(snapshot.thread_title),
        content: text(snapshot.content),
      };
    case "library_material":
      return {
        kind: "library_material",
        title: text(snapshot.title),
        description: text(snapshot.description),
        subject: [text(snapshot.subject_name), text(snapshot.module_code)].filter(Boolean).join(" · "),
      };
  }
}

/** Table-returning functions come back as an array with one row. */
function firstRow<T>(data: unknown): T | null {
  return Array.isArray(data) ? ((data[0] as T | undefined) ?? null) : null;
}

export class SupabaseReportModerationRepository implements ReportModerationRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async list(
    filters: { readonly status: ReportReviewStatus; readonly targetType: ReportTargetType | "all" },
    limit: number,
    offset: number,
  ): Promise<{ readonly reports: AdminReportSummary[]; readonly total: number }> {
    const { data, error } = await this.supabase.rpc("admin_list_reports", {
      p_status: filters.status,
      p_target_type: filters.targetType,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      throw new Error(`Unable to load reports: ${error.message}`);
    }

    const rows = data as SummaryRow[];

    return {
      total: rows[0] ? Number(rows[0].total_count) : 0,
      reports: rows.flatMap((row) =>
        isReportTargetType(row.target_type)
          ? [
              {
                id: row.id,
                targetType: row.target_type,
                targetLabel: row.target_label,
                reason: row.reason,
                details: row.details,
                status: toReportStatus(row.status),
                resolution: toReportResolution(row.resolution),
                reporterName: row.reporter_name ?? "A student",
                reportedName: row.reported_name,
                reportedAccountStatus: row.reported_account_status,
                openReportsOnTarget: Number(row.open_reports_on_target),
                reviewerName: row.reviewer_name,
                createdAt: row.created_at,
                reviewedAt: row.reviewed_at,
              },
            ]
          : [],
      ),
    };
  }

  async find(reportId: number): Promise<AdminReportDetail | null> {
    const { data, error } = await this.supabase.rpc("admin_get_report", { p_report: reportId });

    if (error) {
      throw new Error(`Unable to load report: ${error.message}`);
    }

    if (!data) {
      return null;
    }

    const row = object(data);

    if (!isReportTargetType(row.target_type)) {
      return null;
    }

    const reporter = object(row.reporter);
    const reported = object(row.reported_user);
    const current = object(row.current);

    return {
      id: Number(row.id),
      targetType: row.target_type,
      targetLabel: text(row.target_label),
      reason: text(row.reason),
      details: nullableText(row.details),
      evidence: evidence(row.target_type, object(row.snapshot)),
      status: toReportStatus(text(row.status)),
      resolution: toReportResolution(nullableText(row.resolution)),
      moderatorMessage: nullableText(row.reporter_message),
      internalNote: nullableText(row.internal_note),
      createdAt: text(row.created_at),
      reviewedAt: nullableText(row.reviewed_at),
      reviewerName: nullableText(row.reviewer_name),
      reporter: row.reporter
        ? {
            name: text(reporter.name, "A student"),
            username: nullableText(reporter.username),
            email: nullableText(reporter.email),
          }
        : null,
      reportedUser: row.reported_user
        ? {
            id: text(reported.id),
            name: text(reported.name, "A student"),
            username: nullableText(reported.username),
            email: nullableText(reported.email),
            accountStatus: text(reported.account_status, "active"),
            role: text(reported.role, "student"),
          }
        : null,
      current: { exists: current.exists === true, state: nullableText(current.state) },
      otherReports: (Array.isArray(row.other_reports) ? row.other_reports : []).map((item) => {
        const other = object(item);

        return {
          id: Number(other.id),
          reporterName: text(other.reporter_name, "A student"),
          reason: text(other.reason),
          details: nullableText(other.details),
          status: toReportStatus(text(other.status)),
          createdAt: text(other.created_at),
        };
      }),
    };
  }

  async resolve(input: {
    readonly reportId: number;
    readonly decision: ReportDecision;
    readonly reporterMessage: string | null;
    readonly note: string | null;
  }): Promise<{
    readonly outcome: ResolveOutcome;
    readonly closedReports: number;
    readonly removedPath: string | null;
  }> {
    const { data, error } = await this.supabase.rpc("admin_resolve_report", {
      p_report: input.reportId,
      p_decision: input.decision,
      p_reporter_message: input.reporterMessage,
      p_note: input.note,
    });

    if (error) {
      throw new Error(`Unable to record the decision: ${error.message}`);
    }

    const row = firstRow<{ outcome: unknown; closed_reports: number | null; removed_path: string | null }>(data);

    if (!resolveOutcomes.has(row?.outcome as ResolveOutcome)) {
      throw new Error(`Unexpected decision result: ${String(row?.outcome)}`);
    }

    return {
      outcome: row!.outcome as ResolveOutcome,
      closedReports: Number(row!.closed_reports ?? 0),
      removedPath: row!.removed_path,
    };
  }

  async listAppeals(
    status: "pending" | "decided" | "all",
    limit: number,
    offset: number,
  ): Promise<{ readonly appeals: AdminReportAppeal[]; readonly total: number }> {
    const { data, error } = await this.supabase.rpc("admin_list_report_appeals", {
      p_status: status,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      throw new Error(`Unable to load appeals: ${error.message}`);
    }

    const rows = (data ?? []) as AppealRow[];

    return {
      total: rows[0] ? Number(rows[0].total_count) : 0,
      appeals: rows.flatMap((row) => toAppeal(row) ?? []),
    };
  }

  async findAppeal(appealId: number): Promise<AdminReportAppeal | null> {
    const { data, error } = await this.supabase.rpc("admin_list_report_appeals", {
      p_status: "all",
      p_limit: 1,
      p_offset: 0,
      p_appeal: appealId,
    });

    if (error) {
      throw new Error(`Unable to load appeal: ${error.message}`);
    }

    const row = firstRow<AppealRow>(data);

    return row ? toAppeal(row) : null;
  }

  async decideAppeal(input: {
    readonly appealId: number;
    readonly accept: boolean;
    readonly response: string | null;
  }): Promise<{
    readonly outcome: AppealDecisionOutcome;
    readonly restored: boolean;
    readonly stillSuspended: boolean;
  }> {
    const { data, error } = await this.supabase.rpc("admin_decide_report_appeal", {
      p_appeal: input.appealId,
      p_accept: input.accept,
      p_response: input.response,
    });

    if (error) {
      throw new Error(`Unable to record the appeal decision: ${error.message}`);
    }

    const row = firstRow<{ outcome: unknown; restored: boolean | null; still_suspended: boolean | null }>(data);

    if (!appealDecisionOutcomes.has(row?.outcome as AppealDecisionOutcome)) {
      throw new Error(`Unexpected appeal decision result: ${String(row?.outcome)}`);
    }

    return {
      outcome: row!.outcome as AppealDecisionOutcome,
      restored: row!.restored === true,
      stillSuspended: row!.still_suspended === true,
    };
  }
}
