import Link from "next/link";

import {
  adminForumPath,
  groupCommentsByThread,
  moderatedStatusLabels,
  type ForumModerationFilters,
  type ModeratedComment,
  type ModeratedStatus,
} from "@/models/admin/forum-moderation.model";
import { createInitials } from "@/models/forum/forum.model";
import {
  ForumModerationActions,
  type ModerationFormAction,
} from "@/views/admin/forum-moderation-actions.view";
import { excerpt, formatAdminDateTime } from "@/views/admin/admin-display";
import { Avatar } from "@/views/shared/avatar.view";

interface AdminForumCommentsProps {
  readonly comments: readonly ModeratedComment[];
  readonly filters: ForumModerationFilters;
  readonly moderateAction: ModerationFormAction;
}

const chipClass: Record<ModeratedStatus, string> = {
  published: "ready",
  hidden: "processing",
  deleted: "failed",
};

function StatusChip({ status }: { readonly status: ModeratedStatus }) {
  return <span className={`status-chip ${chipClass[status]}`}>{moderatedStatusLabels[status]}</span>;
}

/** Link to the Comments tab with the current filters, changed as given. */
export function commentsHref(
  filters: ForumModerationFilters,
  changes: { readonly thread?: number | null } = {},
): string {
  const params = new URLSearchParams({ tab: "comments", status: filters.status, view: filters.layout });
  const thread = changes.thread === undefined ? filters.threadId : changes.thread;

  if (filters.search) {
    params.set("q", filters.search);
    params.set("in", filters.searchIn);
  }

  if (thread) {
    params.set("thread", thread.toString());
  }

  return `${adminForumPath}?${params.toString()}`;
}

function PendingBadge({ count }: { readonly count: number }) {
  return count > 0 ? (
    <span className="admin-pending-badge">
      {count} pending report{count === 1 ? "" : "s"}
    </span>
  ) : null;
}

/** One comment: who wrote it, when, what it says, and the moderation buttons. */
function CommentItem({
  comment,
  showPost,
  filters,
  moderateAction,
}: {
  readonly comment: ModeratedComment;
  /** Show which post it replies to (the "Newest first" layout). */
  readonly showPost: boolean;
  readonly filters: ForumModerationFilters;
  readonly moderateAction: ModerationFormAction;
}) {
  const actions = (
    <ForumModerationActions
      kind="comment"
      id={comment.id}
      status={comment.status}
      moderateAction={moderateAction}
    />
  );

  return (
    <article className={`admin-comment ${comment.status}`}>
      <Avatar
        className="forum-avatar"
        initials={createInitials(comment.authorName)}
        url={comment.authorAvatarUrl}
      />
      <div className="admin-comment-body">
        <header className="admin-comment-meta">
          <div>
            <strong>{comment.authorName}</strong>
            {comment.authorUsername ? <span>@{comment.authorUsername}</span> : null}
            <span>· commented {formatAdminDateTime(comment.createdAt)}</span>
          </div>
          <div className="admin-comment-chips">
            <PendingBadge count={comment.pendingReportCount} />
            <StatusChip status={comment.status} />
          </div>
        </header>

        {showPost ? (
          <p className="admin-comment-context">
            Replying to <strong>&ldquo;{comment.threadTitle}&rdquo;</strong>, a post by{" "}
            {comment.threadAuthorName}
            {comment.threadStatus !== "published" ? ` (post ${moderatedStatusLabels[comment.threadStatus].toLowerCase()})` : ""}
            {filters.threadId === null ? (
              <>
                {" · "}
                <Link href={commentsHref(filters, { thread: comment.threadId })}>
                  All comments on this post
                </Link>
              </>
            ) : null}
          </p>
        ) : null}

        <p className="admin-comment-text">{excerpt(comment.content, 600)}</p>

        {comment.status === "published" ? (
          // Keeps the list easy to read: the reason box opens only when needed.
          <details className="admin-moderate-toggle">
            <summary>Hide or remove…</summary>
            {actions}
          </details>
        ) : (
          actions
        )}
      </div>
    </article>
  );
}

/** The Comments tab: grouped under their posts, or newest first. */
export function AdminForumComments({ comments, filters, moderateAction }: AdminForumCommentsProps) {
  if (filters.layout === "latest") {
    return (
      <ul className="lib-review-list">
        {comments.map((comment) => (
          <li className="lib-review-card" key={comment.id}>
            <CommentItem comment={comment} showPost filters={filters} moderateAction={moderateAction} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="lib-review-list">
      {groupCommentsByThread(comments).map((group) => (
        <li className="lib-review-card admin-comment-group" key={group.threadId}>
          <header className="admin-comment-post">
            <Avatar
              className="forum-avatar"
              initials={createInitials(group.threadAuthorName)}
              url={group.threadAuthorAvatarUrl}
            />
            <div className="lib-card-title">
              <small className="admin-comment-post-kicker">Post</small>
              <strong>{group.threadTitle}</strong>
              <small>
                Posted by {group.threadAuthorName} · {group.comments.length} comment
                {group.comments.length === 1 ? "" : "s"} shown
              </small>
            </div>
            <div className="admin-comment-chips">
              <PendingBadge count={group.pendingReportCount} />
              <StatusChip status={group.threadStatus} />
            </div>
          </header>
          <ol className="admin-comment-list" aria-label={`Comments on ${group.threadTitle}`}>
            {group.comments.map((comment) => (
              <li key={comment.id}>
                <CommentItem
                  comment={comment}
                  showPost={false}
                  filters={filters}
                  moderateAction={moderateAction}
                />
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ul>
  );
}
