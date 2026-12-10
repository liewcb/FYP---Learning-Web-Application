import type {
  AdminChangeOutcome,
  AdminUserFilters,
  AdminUserPage,
} from "@/models/admin/admin-users.model";

export interface AdminUsersRepository {
  list(filters: AdminUserFilters, limit: number, offset: number): Promise<AdminUserPage>;
  setStatus(userId: string, suspend: boolean, reason: string | null): Promise<AdminChangeOutcome>;
  setStorageQuota(userId: string, quotaBytes: number): Promise<AdminChangeOutcome>;
  endSessions(userId: string): Promise<number>;
}
