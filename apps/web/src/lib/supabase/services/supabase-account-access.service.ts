import type { SupabaseClient } from "@supabase/supabase-js";

import type { AccountAccessService } from "@/interfaces/services/account-access.interface";

const indefiniteBan = "876000h";

export class SupabaseAccountAccessService implements AccountAccessService {
  constructor(private readonly createAdminClient: () => SupabaseClient) {}

  async block(userId: string): Promise<void> {
    await this.setBan(userId, indefiniteBan);
  }

  async restore(userId: string): Promise<void> {
    await this.setBan(userId, "none");
  }

  private async setBan(userId: string, duration: string): Promise<void> {
    const { error } = await this.createAdminClient().auth.admin.updateUserById(userId, {
      ban_duration: duration,
    });

    if (error) {
      throw new Error(`Unable to update sign-in access: ${error.message}`);
    }
  }
}
