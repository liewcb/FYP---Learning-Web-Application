import type {
  AppealOutcome,
  MyReport,
  ReportedDecision,
  ReportOutcome,
  SubmitReportInput,
} from "@/models/reports/report.model";

export interface ReportRepository {
  submit(input: SubmitReportInput): Promise<ReportOutcome>;
  listMine(limit: number): Promise<MyReport[]>;
  listDecisionsAboutMe(): Promise<ReportedDecision[]>;
  submitAppeal(reportId: number, statement: string): Promise<AppealOutcome>;
}
