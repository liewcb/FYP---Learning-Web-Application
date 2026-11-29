/**
 * Whether other students are shown the viewer in study-buddy recommendations
 * and search (profiles.is_discoverable). A hidden student can still look for
 * others and keeps their buddies, chats and groups; nobody new can send them
 * a request. Students switch it on and off themselves, as often as they like.
 */

export interface BuddyVisibilityState {
  readonly error?: string;
}

export const buddyVisibilityText = {
  label: "Show me in buddy recommendations",
  shown: "Other students can find you and send buddy requests.",
  hidden: "Hidden. No new requests; your buddies and chats stay.",
} as const;

export const buddyVisibilityMessages = {
  signedOut: "Your session expired. Sign in and try again.",
  studentsOnly: "Only student accounts appear in study-buddy recommendations.",
  failed: "This could not be changed. Please try again.",
} as const;
