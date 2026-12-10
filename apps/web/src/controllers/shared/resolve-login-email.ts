import type { UsernameDirectory } from "@/interfaces/services/username-directory.interface";
import { isEmailIdentifier, normaliseEmail } from "@/models/auth/auth.model";
import {
  normaliseUsername,
  validateUsername,
} from "@/models/profile/study-profile.model";

export async function resolveLoginEmail(
  usernames: UsernameDirectory,
  identifier: string,
): Promise<string | null> {
  if (isEmailIdentifier(identifier)) {
    return normaliseEmail(identifier);
  }

  const username = normaliseUsername(identifier);

  if (validateUsername(username, { required: true })) {
    return null;
  }

  return usernames.findLoginEmail(username);
}
