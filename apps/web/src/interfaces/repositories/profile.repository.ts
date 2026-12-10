import type {
  AccountSummary,
  Profile,
  ProfileUpdate,
  ProfileUpdateOutcome,
} from "@/models/profile/profile.model";

export interface ProfileRepository {
  findById(id: string): Promise<Profile | null>;
  updateOwn(id: string, update: ProfileUpdate): Promise<ProfileUpdateOutcome>;
  getOwnAccount(): Promise<AccountSummary | null>;
  setOwnAvatar(id: string, path: string | null): Promise<void>;
  setDiscoverable(id: string, discoverable: boolean): Promise<void>;
}
