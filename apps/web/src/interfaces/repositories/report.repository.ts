import type {
  AppealOutcome,
  MyReport,
  ReportedDecision,
  ReportOutcome,
  SubmitReportInput,
} from "@/models/reports/report.model";

/** Reports sent by the signed-in student, and decisions about them. */
export interface ReportRepository {
  submit(input: SubmitReportInput): Promise<ReportOutcome>;
  /** The student's own reports, newest first. */
  listMine(limit: number): Promise<MyReport[]>;
  /** Upheld reports about the student's profile or content, newest first, without who reported. */
  listDecisionsAboutMe(): Promise<ReportedDecision[]>;
  /** Asks administrators to cancel a decision; once per decision. */
  submitAppeal(reportId: number, statement: string): Promise<AppealOutcome>;
}
