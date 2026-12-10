import type {
  AnalysisQualitySummary, StorageHeavyUser, SystemOverview } from "@/models/admin/system-monitoring.model";

export interface SystemMonitoringRepository {
  overview(): Promise<SystemOverview>;
  heaviestUsers(limit: number): Promise<StorageHeavyUser[]>;
  pingDatabase(): Promise<number>;
  analysisQuality(days: number): Promise<AnalysisQualitySummary>;
}
