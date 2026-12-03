import type {
  AnalysisQualitySummary, StorageHeavyUser, SystemOverview } from "@/models/admin/system-monitoring.model";

export interface SystemMonitoringRepository {
  overview(): Promise<SystemOverview>;
  heaviestUsers(limit: number): Promise<StorageHeavyUser[]>;
  /** Round-trip time of a trivial database call, in milliseconds. */
  pingDatabase(): Promise<number>;
  /** Content-analysis evaluation averages over the last `days` days. */
  analysisQuality(days: number): Promise<AnalysisQualitySummary>;
}
