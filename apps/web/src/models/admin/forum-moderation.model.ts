export const adminForumPath = "/admin/forum";

export const forumModerationTabs = ["reports", "threads", "comments"] as const;
export type ForumModerationTab = (typeof forumModerationTabs)[number];

export const forumModerationTabLabels: Record<ForumModerationTab, string> = {
  reports: "Reports",
  threads: "Threads",
  comments: "Comments",
};

export const forumContentStatuses = ["all", "published", "hidden", "deleted"] as const;

export const forumReportStatuses = ["pending", "actioned", "dismissed", "all"] as const;

export type ModeratedStatus = "published" | "hidden" | "deleted";
export type ModerationKind = "thread" | "comment";
export type ModerationAction = "hide" | "restore" | "delete";

export const moderatedStatusLabels: Record<ModeratedStatus, string> = {
  published: "Published",
  hidden: "Hidden",
  deleted: "Removed",
};

export const reportStatusLabels: Record<string, string> = {
  pending: "Pending",
  actioned: "Actioned",
  dismissed: "Dismissed",
  overturned: "Reversed on appeal",
  reviewed: "Reviewed",
};

export const moderationReasonMax = 500;

/** Where the Comments tab search looks. */
export const commentSearchScopes = ["all", "comment", "author", "post"] as const;
export type CommentSearchScope = (typeof commentSearchScopes)[number];

export const commentSearchScopeLabels: Record<CommentSearchScope, string> = {
  all: "Search everything",
  comment: "Comment text",
  author: "Commenter name",
  post: "Post title",
};

export const commentSearchPlaceholders: Record<CommentSearchScope, string> = {
  all: "Search comments, commenters or post titles",
  comment: "Search what the comment says",
  author: "Search by the commenter's name or username",
  post: "Search by the post's title",
};

/** How the Comments tab lists comments. */
export const commentLayouts = ["grouped", "latest"] as const;
export type CommentLayout = (typeof commentLayouts)[number];

export const commentLayoutLabels: Record<CommentLayout, string> = {
  grouped: "Group by post",
  latest: "Newest first",
};

export interface ForumModerationFilters {
  readonly tab: ForumModerationTab;
  readonly status: string;
  readonly search: string;
  /** Comments tab only. */
  readonly searchIn: CommentSearchScope;
  readonly layout: CommentLayout;
  /** Comments tab only: list the comments on this post alone. */
  readonly threadId: number | null;
}

export interface ModeratedThread {
  readonly id: number;
  readonly title: string;
  readonly content: string;
  readonly status: ModeratedStatus;
  readonly authorName: string;
  readonly authorAvatarUrl: string | null;
  readonly commentCount: number;
  readonly upvoteCount: number;
  readonly pendingReportCount: number;
  readonly createdAt: string;
  readonly topics: readonly string[];
  /** "community" (Everyone) or "connections" (Study buddies only). */
  readonly visibility: "community" | "connections";
}

export interface ModeratedComment {
  readonly id: number;
  readonly threadId: number;
  readonly threadTitle: string;
  readonly threadStatus: ModeratedStatus;
  /** Who wrote the post this comment replies to. */
  readonly threadAuthorName: string;
  readonly threadAuthorAvatarUrl: string | null;
  readonly content: string;
  readonly status: ModeratedStatus;
  /** Who wrote the comment. */
  readonly authorName: string;
  readonly authorUsername: string | null;
  readonly authorAvatarUrl: string | null;
  readonly pendingReportCount: number;
  readonly createdAt: string;
}

/** The comments of one post, for the "Group by post" layout. */
export interface CommentThreadGroup {
  readonly threadId: number;
  readonly threadTitle: string;
  readonly threadStatus: ModeratedStatus;
  readonly threadAuthorName: string;
  readonly threadAuthorAvatarUrl: string | null;
  readonly comments: readonly ModeratedComment[];
  readonly pendingReportCount: number;
}

/**
 * Groups comments by the post they reply to. Posts keep the order of their
 * newest listed comment; comments inside a post read oldest first, like the forum.
 */
export function groupCommentsByThread(comments: readonly ModeratedComment[]): CommentThreadGroup[] {
  const groups = new Map<number, ModeratedComment[]>();

  for (const comment of comments) {
    const list = groups.get(comment.threadId);

    if (list) {
      list.push(comment);
    } else {
      groups.set(comment.threadId, [comment]);
    }
  }

  return [...groups.values()].map((list) => {
    const first = list[0];

    return {
      threadId: first.threadId,
      threadTitle: first.threadTitle,
      threadStatus: first.threadStatus,
      threadAuthorName: first.threadAuthorName,
      threadAuthorAvatarUrl: first.threadAuthorAvatarUrl,
      comments: [...list].reverse(),
      pendingReportCount: list.reduce((total, comment) => total + comment.pendingReportCount, 0),
    };
  });
}

export interface ForumReport {
  readonly id: number;
  readonly targetKind: ModerationKind;
  readonly targetId: number;
  readonly threadTitle: string;
  readonly targetContent: string;
  readonly targetStatus: ModeratedStatus;
  readonly targetAuthorName: string;
  readonly reporterName: string;
  readonly reason: string;
  readonly status: string;
  readonly createdAt: string;
  readonly reviewedAt: string | null;
}

export type ForumModerationModel =
  | { readonly tab: "reports"; readonly filters: ForumModerationFilters; readonly reports: readonly ForumReport[]; readonly pendingCount: number }
  | { readonly tab: "threads"; readonly filters: ForumModerationFilters; readonly threads: readonly ModeratedThread[]; readonly pendingCount: number }
  | { readonly tab: "comments"; readonly filters: ForumModerationFilters; readonly comments: readonly ModeratedComment[]; readonly pendingCount: number };

export interface ModerationActionState {
  readonly error?: string;
  readonly notice?: string;
}

export type ModerationOutcome = "updated" | "unchanged" | "not_found" | "invalid" | "reason_required";

export const moderationMessages: Record<Exclude<ModerationOutcome, "updated">, string> = {
  unchanged: "Nothing changed. The post was already in that state.",
  not_found: "That post or report no longer exists.",
  invalid: "This moderation action could not be understood.",
  reason_required: "Give a reason. It is kept in the audit log.",
};

export const moderationNotices: Record<ModerationAction, string> = {
  hide: "Hidden from students. Related reports were marked as actioned.",
  delete: "Removed from the forum. Related reports were marked as actioned.",
  restore: "Restored and visible to students again.",
};

type SearchParamValue = string | string[] | undefined;

function firstValue(value: SearchParamValue): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function parseForumModerationFilters(params: {
  readonly tab?: SearchParamValue;
  readonly status?: SearchParamValue;
  readonly q?: SearchParamValue;
  readonly in?: SearchParamValue;
  readonly view?: SearchParamValue;
  readonly thread?: SearchParamValue;
}): ForumModerationFilters {
  const tabValue = firstValue(params.tab);
  const tab = (forumModerationTabs as readonly string[]).includes(tabValue)
    ? (tabValue as ForumModerationTab)
    : "reports";
  const status = firstValue(params.status);
  const allowed: readonly string[] =
    tab === "reports" ? forumReportStatuses : forumContentStatuses;

  const searchIn = firstValue(params.in);
  const layout = firstValue(params.view);
  const thread = firstValue(params.thread);
  const threadId = /^\d+$/.test(thread) ? Number(thread) : null;

  return {
    tab,
    status: allowed.includes(status) ? status : allowed[0],
    search: firstValue(params.q).trim().slice(0, 100),
    searchIn: (commentSearchScopes as readonly string[]).includes(searchIn)
      ? (searchIn as CommentSearchScope)
      : "all",
    layout: (commentLayouts as readonly string[]).includes(layout) ? (layout as CommentLayout) : "grouped",
    threadId: threadId !== null && Number.isSafeInteger(threadId) && threadId > 0 ? threadId : null,
  };
}

export function isModerationKind(value: string): value is ModerationKind {
  return value === "thread" || value === "comment";
}

export function isModerationAction(value: string): value is ModerationAction {
  return value === "hide" || value === "restore" || value === "delete";
}

export function toModeratedStatus(value: string): ModeratedStatus {
  return value === "hidden" || value === "deleted" ? value : "published";
}
