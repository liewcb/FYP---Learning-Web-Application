export interface AccountAccessService {
  block(userId: string): Promise<void>;
  restore(userId: string): Promise<void>;
}
