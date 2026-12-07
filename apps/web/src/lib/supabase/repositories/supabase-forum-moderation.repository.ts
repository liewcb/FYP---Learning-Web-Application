import type { SupabaseClient } from "@supabase/supabase-js";

import type { ForumModerationRepository } from "@/interfaces/repositories/forum-moderation.repository";
import { loadAvatarUrls } from "@/lib/supabase/repositories/avatar-urls";
import {
  toModeratedStatus,
  type CommentSearchScope,
  type ForumReport,
  type ModeratedComment,
  type ModeratedThread,
  type ModerationAction,
  type ModerationKind,
  type ModerationOutcome,
} from "@/models/admin/forum-moderation.model";

interface ThreadRow {
  id: number;
  title: string;
  content: string;
  status: string;
  author_id: string | null;
  author_name: string;
  comment_count: number | string;
  upvote_count: number | string;
  pending_report_count: number | string;
  created_at: string;
}

interface CommentRow {
  id: number;
  thread_id: number;
  thread_title: string;
  thread_status: string;
  thread_author_id: string | null;
  thread_author_name: string;
  content: string;
  status: string;
  author_id: string | null;
  author_name: string;
  author_username: string | null;
  pending_report_count: number | string;
  created_at: string;
}

interface ReportRow {
  id: number;
  target_kind: string;
  target_id: number;
  thread_title: string | null;
  target_content: string | null;
  target_status: string | null;
  target_author_name: string;
  reporter_name: string;
  reason: string;
  status: string;
  created_at: string;
  reviewed_at: string | null;
}

const outcomes = new Set<ModerationOutcome>([
  "updated",
  "unchanged",
  "not_found",
  "invalid",
  "reason_required",
]);

function outcome(value: unknown): ModerationOutcome {
  return typeof value === "string" && outcomes.has(value as ModerationOutcome)
    ? (value as ModerationOutcome)
    : "invalid";
}

export class SupabaseForumModerationRepository implements ForumModerationRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async listReports(status: string, limit: number): Promise<ForumReport[]> {
    const { data, error } = await this.supabase.rpc("admin_list_forum_reports", {
      p_status: status,
      p_limit: limit,
    });

    if (error) {
      throw new Error(`Unable to load forum reports: ${error.message}`);
    }

    return ((data ?? []) as ReportRow[]).map((row) => ({
      id: row.id,
      targetKind: row.target_kind === "comment" ? "comment" : "thread",
      targetId: row.target_id,
      threadTitle: row.thread_title ?? "Deleted thread",
      targetContent: row.target_content ?? "",
      targetStatus: toModeratedStatus(row.target_status ?? "deleted"),
      targetAuthorName: row.target_author_name,
      reporterName: row.reporter_name,
      reason: row.reason,
      status: row.status,
      createdAt: row.created_at,
      reviewedAt: row.reviewed_at,
    }));
  }

  async listThreads(status: string, search: string, limit: number): Promise<ModeratedThread[]> {
    const { data, error } = await this.supabase.rpc("admin_list_forum_threads", {
      p_status: status,
      p_search: search || null,
      p_limit: limit,
    });

    if (error) {
      throw new Error(`Unable to load forum threads: ${error.message}`);
    }

    const rows = (data ?? []) as ThreadRow[];
    const [details, avatars] = await Promise.all([
      this.threadDetails(rows.map((row) => row.id)),
      loadAvatarUrls(this.supabase, rows.map((row) => row.author_id)),
    ]);

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      content: row.content,
      status: toModeratedStatus(row.status),
      authorName: row.author_name,
      authorAvatarUrl: (row.author_id && avatars.get(row.author_id)) || null,
      commentCount: Number(row.comment_count),
      upvoteCount: Number(row.upvote_count),
      pendingReportCount: Number(row.pending_report_count),
      createdAt: row.created_at,
      topics: details.get(row.id)?.topics ?? [],
      visibility: details.get(row.id)?.visibility ?? "community",
    }));
  }

  /** Topics and audience of listed threads; empty when unavailable. */
  private async threadDetails(
    ids: readonly number[],
  ): Promise<Map<number, { topics: string[]; visibility: "community" | "connections" }>> {
    if (ids.length === 0) {
      return new Map();
    }

    const { data, error } = await this.supabase.rpc("admin_forum_thread_details", {
      p_ids: [...ids],
    });

    if (error) {
      // The list still works without these labels (for example before the migration).
      console.error("Forum thread details could not be loaded.", error);
      return new Map();
    }

    return new Map(
      ((data ?? []) as { id: number; topics: string[] | null; visibility: string }[]).map((row) => [
        Number(row.id),
        {
          topics: row.topics ?? [],
          visibility: row.visibility === "connections" ? "connections" : "community",
        },
      ]),
    );
  }

  async listComments(
    query: {
      readonly status: string;
      readonly search: string;
      readonly searchIn: CommentSearchScope;
      readonly threadId: number | null;
    },
    limit: number,
  ): Promise<ModeratedComment[]> {
    const { data, error } = await this.supabase.rpc("admin_list_forum_comments", {
      p_status: query.status,
      p_search: query.search || null,
      p_limit: limit,
      p_search_in: query.searchIn,
      p_thread_id: query.threadId,
    });

    if (error) {
      throw new Error(`Unable to load forum comments: ${error.message}`);
    }

    const rows = (data ?? []) as CommentRow[];
    const avatars = await loadAvatarUrls(
      this.supabase,
      rows.flatMap((row) => [row.author_id, row.thread_author_id]),
    );
    const avatarOf = (id: string | null) => (id && avatars.get(id)) || null;

    return rows.map((row) => ({
      id: row.id,
      threadId: row.thread_id,
      threadTitle: row.thread_title,
      threadStatus: toModeratedStatus(row.thread_status),
      threadAuthorName: row.thread_author_name,
      threadAuthorAvatarUrl: avatarOf(row.thread_author_id),
      content: row.content,
      status: toModeratedStatus(row.status),
      authorName: row.author_name,
      authorUsername: row.author_username,
      authorAvatarUrl: avatarOf(row.author_id),
      pendingReportCount: Number(row.pending_report_count),
      createdAt: row.created_at,
    }));
  }

  async moderate(
    kind: ModerationKind,
    id: number,
    action: ModerationAction,
    reason: string | null,
  ): Promise<ModerationOutcome> {
    const { data, error } = await this.supabase.rpc("admin_moderate_forum_content", {
      p_kind: kind,
      p_id: id,
      p_action: action,
      p_reason: reason,
    });

    if (error) {
      throw new Error(`Unable to moderate forum content: ${error.message}`);
    }

    return outcome(data);
  }

  async dismissReport(reportId: number, note: string | null): Promise<ModerationOutcome> {
    const { data, error } = await this.supabase.rpc("admin_dismiss_forum_report", {
      p_report: reportId,
      p_note: note,
    });

    if (error) {
      throw new Error(`Unable to dismiss report: ${error.message}`);
    }

    return outcome(data);
  }
}
