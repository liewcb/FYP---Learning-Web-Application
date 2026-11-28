/**
 * Feeds on the forum page. "for_you" is ranked by the viewer's interests
 * (see forum-feed.model.ts); "latest" is every post they can see, newest
 * first; "connections" is posts by their study buddies.
 */
export const forumFeedScopes = ["for_you", "latest", "connections", "mine"] as const;

export type ForumFeedScope = (typeof forumFeedScopes)[number];
export type ForumVisibility = "community" | "connections";
export type ForumContentStatus = "published" | "hidden" | "deleted";

export const forumVisibilityLabels: Record<ForumVisibility, string> = {
  community: "Everyone",
  connections: "Study buddies only",
};

export function isForumVisibility(value: unknown): value is ForumVisibility {
  return value === "community" || value === "connections";
}

/** Why a post appears in the "For you" feed, shown above the post. */
export type ForumFeedReason =
  | { readonly kind: "followed_topic"; readonly topic: string }
  | { readonly kind: "interest_topic"; readonly topic: string }
  | { readonly kind: "buddy" }
  | { readonly kind: "popular" }
  | { readonly kind: "recent" };

export interface ForumAuthor {
  readonly id: string;
  readonly displayName: string;
  readonly username: string | null;
  readonly avatarPath: string | null;
  readonly initials: string;
  /** Link to their profile picture, or null to show initials. */
  readonly avatarUrl: string | null;
}

export interface ForumAttachment {
  readonly id: number;
  readonly threadId: number;
  readonly storagePath: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly position: number;
  readonly url: string | null;
}

export interface ForumComment {
  readonly id: number;
  readonly threadId: number;
  readonly author: ForumAuthor;
  readonly parentCommentId: number | null;
  readonly content: string;
  readonly status: ForumContentStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly canDelete: boolean;
}

export interface ForumThread {
  readonly id: number;
  readonly author: ForumAuthor;
  readonly title: string;
  readonly content: string;
  readonly visibility: ForumVisibility;
  readonly topics: readonly string[];
  readonly status: ForumContentStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly attachments: readonly ForumAttachment[];
  readonly comments: readonly ForumComment[];
  readonly upvoteCount: number;
  readonly viewerHasUpvoted: boolean;
  readonly canDelete: boolean;
  /** Only set in the "For you" feed. */
  readonly feedReason?: ForumFeedReason;
}

export interface CreateForumThreadInput {
  readonly authorId: string;
  readonly title: string;
  readonly content: string;
  readonly visibility: ForumVisibility;
  readonly topics: readonly string[];
}

export interface CreateForumAttachmentInput {
  readonly threadId: number;
  readonly uploaderId: string;
  readonly storagePath: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly position: number;
}

export interface CreateForumCommentInput {
  readonly threadId: number;
  readonly authorId: string;
  readonly content: string;
  readonly parentCommentId?: number | null;
}

export interface ForumThreadFormValues {
  readonly title: string;
  readonly content: string;
}

/** A new post also chooses its audience and topics. */
export interface ForumNewThreadValues extends ForumThreadFormValues {
  readonly visibility: string;
  readonly topics: readonly string[];
}

export interface ForumThreadFormState {
  readonly error?: string;
  readonly notice?: string;
  /** Set after a successful post so the form can start fresh. */
  readonly postedAt?: number;
  readonly fieldErrors?: Partial<
    Record<"title" | "content" | "attachments" | "topics" | "visibility", string>
  >;
  readonly values?: ForumNewThreadValues;
}

export interface ForumCommentFormState {
  readonly error?: string;
  readonly notice?: string;
  readonly value?: string;
}

export const forumRules = {
  titleMinLength: 5,
  titleMaxLength: 160,
  contentMinLength: 10,
  contentMaxLength: 5000,
  commentMaxLength: 1500,
  maxTopics: 5,
  topicMaxLength: 30,
  maxFollowedTopics: 30,
  maxAttachments: 4,
  maxAttachmentBytes: 10 * 1024 * 1024,
  maxCombinedAttachmentBytes: 25 * 1024 * 1024,
  allowedAttachmentTypes: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
} as const;

const allowedAttachmentTypes = new Set<string>(forumRules.allowedAttachmentTypes);

export function parseForumFeedScope(value: string | string[] | undefined): ForumFeedScope {
  const candidate = Array.isArray(value) ? value[0] : value;

  // Old links used "community" for what is now the Latest feed.
  if (candidate === "community") {
    return "latest";
  }

  return forumFeedScopes.includes(candidate as ForumFeedScope)
    ? (candidate as ForumFeedScope)
    : "for_you";
}

/* ---------- Topics ---------- */

/** "Software Security!" -> "software-security"; null when nothing usable is left. */
export function normalizeForumTopic(raw: string): string | null {
  const topic = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, forumRules.topicMaxLength)
    .replace(/-$/, "");

  return topic ? topic : null;
}

export type ForumTopicsValidation =
  | { readonly ok: true; readonly topics: string[] }
  | { readonly ok: false; readonly error: string };

/** A post needs 1-5 topics; duplicates are merged after normalising. */
export function validateForumTopics(raw: readonly string[]): ForumTopicsValidation {
  const topics = [
    ...new Set(
      raw
        .flatMap((value) => value.split(","))
        .map(normalizeForumTopic)
        .filter((topic): topic is string => topic !== null),
    ),
  ];

  if (topics.length === 0) {
    return { ok: false, error: "Add at least one topic so classmates can find your post." };
  }

  if (topics.length > forumRules.maxTopics) {
    return { ok: false, error: `Use up to ${forumRules.maxTopics} topics.` };
  }

  return { ok: true, topics };
}

/** Forum link for a feed, optionally filtered to one topic. */
export function forumHref(scope: ForumFeedScope, topic: string | null): string {
  return topic
    ? `/forum?scope=${scope}&topic=${encodeURIComponent(topic)}`
    : `/forum?scope=${scope}`;
}

export function parseForumTopicFilter(value: string | string[] | undefined): string | null {
  const candidate = Array.isArray(value) ? value[0] : value;

  return candidate ? normalizeForumTopic(candidate) : null;
}

export interface ForumTopicCount {
  readonly topic: string;
  readonly threadCount: number;
}

/** Everything the forum page needs besides the posts. */
/** A chip in the topic bar above the feed. */
export interface ForumTopicChip {
  readonly topic: string;
  /** followed: chosen by the student; learned: from their activity; popular: browsing. */
  readonly kind: "followed" | "learned" | "popular";
}

export interface ForumFeedContext {
  readonly followedTopics: readonly string[];
  readonly popularTopics: readonly ForumTopicCount[];
  readonly buddyCount: number;
  /** Chips for the bar above the feed, in display order. */
  readonly topicChips: readonly ForumTopicChip[];
  /**
   * True for a student with no followed topics, no forum activity and no
   * study buddies: For you shows the topic picker instead of posts.
   */
  readonly needsTopicPicker: boolean;
}

/** Shown in the topic picker when the forum has few popular topics yet. */
export const starterForumTopics = [
  "programming",
  "databases",
  "software-engineering",
  "networking",
  "software-security",
  "artificial-intelligence",
  "mathematics",
  "web-development",
] as const;

export const maxPickedTopics = 10;

export interface ForumTopicFollowState {
  readonly error?: string;
}

export function createInitials(displayName: string): string {
  const initials = displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return initials || "ST";
}

export function isImageAttachment(attachment: ForumAttachment): boolean {
  return attachment.mimeType.startsWith("image/");
}

export type ForumThreadValidationResult =
  | {
      readonly ok: true;
      readonly value: ForumThreadFormValues;
      readonly attachments: readonly File[];
    }
  | {
      readonly ok: false;
      readonly fieldErrors: ForumThreadFormState["fieldErrors"];
    };

export function validateForumThread(
  values: ForumThreadFormValues,
  attachments: readonly File[],
): ForumThreadValidationResult {
  const title = values.title.trim();
  const content = values.content.trim();
  const fieldErrors: NonNullable<ForumThreadFormState["fieldErrors"]> = {};

  if (
    title.length < forumRules.titleMinLength ||
    title.length > forumRules.titleMaxLength
  ) {
    fieldErrors.title = `Title must be ${forumRules.titleMinLength}–${forumRules.titleMaxLength} characters.`;
  }

  if (
    content.length < forumRules.contentMinLength ||
    content.length > forumRules.contentMaxLength
  ) {
    fieldErrors.content = `Post must be ${forumRules.contentMinLength}–${forumRules.contentMaxLength} characters.`;
  }

  if (attachments.length > forumRules.maxAttachments) {
    fieldErrors.attachments = `Attach no more than ${forumRules.maxAttachments} files.`;
  } else {
    const unsupported = attachments.find(
      (file) => !allowedAttachmentTypes.has(file.type),
    );
    const oversized = attachments.find(
      (file) => file.size > forumRules.maxAttachmentBytes,
    );
    const totalBytes = attachments.reduce((total, file) => total + file.size, 0);

    if (unsupported) {
      fieldErrors.attachments =
        "Attachments must be JPEG, PNG, WebP, PDF or DOCX files.";
    } else if (oversized) {
      fieldErrors.attachments = "Each attachment must be 10 MB or smaller.";
    } else if (totalBytes > forumRules.maxCombinedAttachmentBytes) {
      fieldErrors.attachments = "Combined attachments must be 25 MB or smaller.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return { ok: true, value: { title, content }, attachments };
}

export function validateForumComment(content: string): string | null {
  const value = content.trim();

  if (!value) {
    return "Write a comment before posting.";
  }

  if (value.length > forumRules.commentMaxLength) {
    return `Comment must be ${forumRules.commentMaxLength} characters or fewer.`;
  }

  return null;
}


/** Students flag a post or comment for administrators to review. */
export interface ForumReportFormState {
  readonly error?: string;
  readonly notice?: string;
}

/* ---------- Editing your own posts ---------- */

export interface ForumEditFormState {
  readonly error?: string;
  readonly notice?: string;
  readonly fieldErrors?: Partial<Record<"title" | "content", string>>;
}

export interface UpdateForumThreadInput {
  readonly threadId: number;
  readonly authorId: string;
  readonly title: string;
  readonly content: string;
}

export interface UpdateForumCommentInput {
  readonly commentId: number;
  readonly authorId: string;
  readonly content: string;
}

/** Same rules as a new post, without attachments (those are not editable). */
export function validateForumThreadEdit(
  values: ForumThreadFormValues,
): { ok: true; value: ForumThreadFormValues } | { ok: false; fieldErrors: ForumEditFormState["fieldErrors"] } {
  const result = validateForumThread(values, []);

  return result.ok
    ? { ok: true, value: result.value }
    : { ok: false, fieldErrors: { title: result.fieldErrors?.title, content: result.fieldErrors?.content } };
}

/** A post counts as edited when it changed more than a minute after posting. */
export function isEdited(createdAt: string, updatedAt: string): boolean {
  return Date.parse(updatedAt) - Date.parse(createdAt) > 60_000;
}
