/**
 * The Athenix preset avatars in public/avatar-presets (see its manifest.json).
 * A profile that uses one stores "preset:<id>" instead of an uploaded file.
 * Add new presets here as well as to the folder; unknown ids are not shown.
 */

export interface AvatarPreset {
  readonly id: string;
  /** Describes the picture, for screen readers. */
  readonly alt: string;
  readonly kind: "person" | "owl";
}

export const avatarPresets: readonly AvatarPreset[] = [
  { id: "athenix-avatar-01", alt: "Woman wearing a rose hijab", kind: "person" },
  { id: "athenix-avatar-02", alt: "Man with side-parted black hair and round gold glasses", kind: "person" },
  { id: "athenix-avatar-03", alt: "Woman with long straight black hair in a navy blazer", kind: "person" },
  { id: "athenix-avatar-04", alt: "Man with an afro in a gold hoodie", kind: "person" },
  { id: "athenix-avatar-05", alt: "Sikh man with a navy turban and full beard", kind: "person" },
  { id: "athenix-avatar-06", alt: "Woman with a hair bun and gold hoop earrings", kind: "person" },
  { id: "athenix-avatar-07", alt: "Person in an Athenix owl-ear hoodie", kind: "person" },
  { id: "athenix-avatar-08", alt: "Man with a buzz cut and short beard", kind: "person" },
  { id: "athenix-avatar-09", alt: "Woman with long curly hair", kind: "person" },
  { id: "athenix-avatar-10", alt: "Woman with a black bob and fringe in a gold cardigan", kind: "person" },
  { id: "athenix-avatar-11", alt: "Man with curly hair and square glasses", kind: "person" },
  { id: "athenix-avatar-12", alt: "Woman with a brown ponytail in a navy hoodie", kind: "person" },
  { id: "athenix-avatar-13", alt: "Older man with a grey beard and round glasses", kind: "person" },
  { id: "athenix-avatar-14", alt: "Woman with long box braids", kind: "person" },
  { id: "athenix-avatar-15", alt: "Woman wearing a navy hijab", kind: "person" },
  { id: "athenix-avatar-16", alt: "Man wearing a songkok and baju Melayu", kind: "person" },
  { id: "athenix-avatar-17", alt: "Woman with long wavy auburn hair and freckles", kind: "person" },
  { id: "athenix-avatar-18", alt: "Man with a man bun and headphones", kind: "person" },
  { id: "athenix-avatar-19", alt: "Older woman with short grey curls and round glasses", kind: "person" },
  { id: "athenix-avatar-20", alt: "Graduate in a mortarboard cap with a gold tassel", kind: "person" },
  { id: "athenix-avatar-21", alt: "Woman with side-swept black hair and a bindi", kind: "person" },
  { id: "athenix-avatar-22", alt: "Man with wavy blond hair and stubble", kind: "person" },
  { id: "athenix-avatar-23", alt: "Person in a gold beanie with a hearing aid", kind: "person" },
  { id: "athenix-avatar-24", alt: "Man with long locs", kind: "person" },
  { id: "athenix-avatar-25", alt: "Athenix owl", kind: "owl" },
  { id: "athenix-avatar-26", alt: "Athenix owl on gold", kind: "owl" },
  { id: "athenix-avatar-27", alt: "Athenix owl in a graduation cap", kind: "owl" },
  { id: "athenix-avatar-28", alt: "Athenix owl with headphones", kind: "owl" },
  { id: "athenix-avatar-29", alt: "Athenix owl reading a book", kind: "owl" },
  { id: "athenix-avatar-30", alt: "Athenix owl with a scarf", kind: "owl" },
];

const presetPrefix = "preset:";
const presetsById = new Map(avatarPresets.map((preset) => [preset.id, preset]));

export function findAvatarPreset(id: unknown): AvatarPreset | null {
  return typeof id === "string" ? (presetsById.get(id) ?? null) : null;
}

/** The value stored in profiles.avatar_path for a preset. */
export function presetAvatarPath(id: string): string {
  return `${presetPrefix}${id}`;
}

/** The preset a stored avatar_path names, or null when it is not a known preset. */
export function parsePresetAvatarPath(path: unknown): AvatarPreset | null {
  return typeof path === "string" && path.startsWith(presetPrefix)
    ? findAvatarPreset(path.slice(presetPrefix.length))
    : null;
}

/** Static file: vector, so it stays sharp at any size. */
export function avatarPresetSrc(preset: AvatarPreset): string {
  return `/avatar-presets/svg/${preset.id}.svg`;
}
