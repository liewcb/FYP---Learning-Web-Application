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
