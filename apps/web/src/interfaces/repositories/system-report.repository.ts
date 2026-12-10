import type { ReportActivity } from "@/models/admin/system-report.model";

export interface SystemReportRepository {
  activity(days: number, record: boolean): Promise<ReportActivity>;
}
