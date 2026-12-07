import type { ReportRepository } from "@/interfaces/repositories/report.repository";
import {
  appealOutcomeState,
  appealRules,
  isReportReason,
  isReportTargetType,
  reportOutcomeState,
  reportRules,
  type AppealFormState,
  type MyReport,
  type ReportedDecision,
  type ReportFormState,
  type ReportTarget,
} from "@/models/reports/report.model";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const myReportsLimit = 100;

/** Raw values from a report form. */
export interface ReportFormInput {
  readonly targetType: unknown;
  readonly targetId: unknown;
  readonly targetUserId: unknown;
  readonly reason: unknown;
  readonly details: unknown;
}

function parseTarget(input: ReportFormInput): ReportTarget | null {
  if (!isReportTargetType(input.targetType)) {
    return null;
  }

  if (input.targetType === "user") {
    return typeof input.targetUserId === "string" && uuidPattern.test(input.targetUserId)
      ? { type: "user", userId: input.targetUserId }
      : null;
  }

  const id = Number(input.targetId);

  return Number.isSafeInteger(id) && id > 0 ? { type: input.targetType, id } : null;
}

/** Students report profiles, messages, posts and materials. */
export class ReportController {
  constructor(private readonly reports: ReportRepository) {}

  async submit(input: ReportFormInput): Promise<ReportFormState> {
    const target = parseTarget(input);
    const details = typeof input.details === "string" ? input.details.trim() : "";

    if (!target) {
      return { error: "This can no longer be reported. It may have been removed." };
    }

    if (!isReportReason(input.reason)) {
      return { error: "Choose a reason for the report." };
    }

    if (details.length > reportRules.detailsMax) {
      return { error: `Keep the details under ${reportRules.detailsMax} characters.` };
    }

    if (input.reason === "other" && !details) {
      return { error: "Describe the problem so a moderator knows what to look for." };
    }

    try {
      const outcome = await this.reports.submit({
        target,
        reason: input.reason,
        details: details || null,
      });

      return reportOutcomeState(outcome);
    } catch (error) {
      console.error("Report failed.", error);
      return { error: "The report could not be sent. Please try again." };
    }
  }

  async listMine(): Promise<MyReport[]> {
    return this.reports.listMine(myReportsLimit);
  }

  /** Upheld reports about the student, each with its appeal if one was sent. */
  async listAboutMe(): Promise<ReportedDecision[]> {
    return this.reports.listDecisionsAboutMe();
  }

  async submitAppeal(input: { readonly reportId: unknown; readonly statement: unknown }): Promise<AppealFormState> {
    const reportId = Number(input.reportId);
    const statement = typeof input.statement === "string" ? input.statement.trim() : "";

    if (!Number.isSafeInteger(reportId) || reportId <= 0) {
      return appealOutcomeState("not_found");
    }

    if (statement.length < appealRules.statementMin) {
      return { error: `Explain in at least ${appealRules.statementMin} characters why the decision is wrong.` };
    }

    if (statement.length > appealRules.statementMax) {
      return { error: `Keep your statement under ${appealRules.statementMax} characters.` };
    }

    try {
      return appealOutcomeState(await this.reports.submitAppeal(reportId, statement));
    } catch (error) {
      console.error("Appeal failed.", error);
      return { error: "The appeal could not be sent. Please try again." };
    }
  }
}
