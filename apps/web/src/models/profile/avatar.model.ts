import { avatarPresetSrc, parsePresetAvatarPath } from "@/models/profile/avatar-presets";

export const avatarTypes = ["image/webp", "image/jpeg", "image/png"] as const;

export type AvatarType = (typeof avatarTypes)[number];

export const avatarRules = {
  pixels: 256,
  maxBytes: 1_048_576,
  maxSourceBytes: 15 * 1_048_576,
} as const;

export const avatarExtensions: Readonly<Record<AvatarType, string>> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const avatarPathPattern = new RegExp(`^(${uuid})/(${uuid})\\.(webp|jpg|png)$`);

export function parseAvatarPath(value: unknown): { readonly ownerId: string; readonly path: string } | null {
  if (typeof value !== "string") {
    return null;
  }

  const match = avatarPathPattern.exec(value);

  return match ? { ownerId: match[1], path: value } : null;
}

export function avatarHref(path: string | null | undefined): string | null {
  const preset = parsePresetAvatarPath(path);

  if (preset) {
    return avatarPresetSrc(preset);
  }

  return parseAvatarPath(path) ? `/avatars/${path}` : null;
}

export function detectAvatarType(bytes: Uint8Array): AvatarType | null {
  const startsWith = (...values: number[]) => values.every((value, index) => bytes[index] === value);

  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    return "image/png";
  }

  if (startsWith(0xff, 0xd8, 0xff)) {
    return "image/jpeg";
  }

  // "RIFF" <size> "WEBP"
  if (
    startsWith(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export type AvatarUpdateState =
  | { readonly status: "saved"; readonly avatarUrl: string | null }
  | { readonly status: "failed"; readonly error: string };

export const avatarMessages = {
  signedOut: "Your session has expired. Please log in again.",
  notImage: "Choose a JPG, PNG or WebP picture.",
  tooLarge: "That picture is too large. Choose a smaller one.",
  unavailable: "Your picture could not be saved. Please try again.",
  unknownPreset: "Choose one of the avatars shown.",
} as const;
