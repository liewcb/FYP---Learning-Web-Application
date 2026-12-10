import type { AvatarType } from "@/models/profile/avatar.model";

export interface AvatarStorage {
  upload(ownerId: string, body: Blob, type: AvatarType): Promise<string>;
  remove(path: string): Promise<void>;
  createViewUrl(path: string): Promise<string | null>;
}
