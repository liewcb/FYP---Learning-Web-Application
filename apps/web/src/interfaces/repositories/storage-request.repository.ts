import type {
  AdminStorageRequest,
  StorageRequest,
  StorageRequestOutcome,
  StorageUsage,
} from "@/models/storage/storage-request.model";

export interface StorageRequestRepository {
  myUsage(): Promise<StorageUsage | null>;
  listMine(): Promise<StorageRequest[]>;
  create(additionalBytes: number, reason: string): Promise<StorageRequestOutcome>;
  cancel(requestId: number): Promise<StorageRequestOutcome>;
  listForReview(status: string, limit: number): Promise<AdminStorageRequest[]>;
  decide(requestId: number, approve: boolean, note: string | null): Promise<StorageRequestOutcome>;
}
