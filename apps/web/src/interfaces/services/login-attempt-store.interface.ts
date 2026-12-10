import type {
  AttemptPolicy,
  FailedAttemptResult,
} from "@/models/auth/login-attempts.model";

export interface LoginAttemptStore {
  getLockedUntil(key: string): Promise<Date | null>;
  recordFailure(key: string, policy: AttemptPolicy): Promise<FailedAttemptResult>;
  clear(key: string): Promise<void>;
}
