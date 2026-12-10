import type {
  CreateForumAttachmentInput,
  CreateForumCommentInput,
  CreateForumThreadInput,
  ForumThread,
  ForumTopicCount,
  UpdateForumCommentInput,
  UpdateForumThreadInput,
} from "@/models/forum/forum.model";
import type { FeedCandidate, InterestSignal } from "@/models/forum/forum-feed.model";

export interface ForumRepository {
  listThreads(input: {
    readonly scope: "latest" | "mine" | "connections";
    readonly viewerId: string;
    readonly limit: number;
    readonly topic: string | null;
    readonly authorIds?: readonly string[];
  }): Promise<ForumThread[]>;
  listFeedCandidates(input: {
    readonly sinceDays: number;
    readonly limit: number;
    readonly topic: string | null;
  }): Promise<FeedCandidate[]>;
  findThreadsByIds(ids: readonly number[], viewerId: string): Promise<ForumThread[]>;
  listStudyBuddyIds(viewerId: string): Promise<string[]>;
  listInterestSignals(): Promise<InterestSignal[]>;
  listFollowedTopics(viewerId: string): Promise<string[]>;
  followTopic(viewerId: string, topic: string): Promise<void>;
  unfollowTopic(viewerId: string, topic: string): Promise<void>;
  listPopularTopics(limit: number): Promise<ForumTopicCount[]>;
  createThread(input: CreateForumThreadInput): Promise<number>;
  createAttachment(input: CreateForumAttachmentInput): Promise<void>;
  listAttachmentPaths(threadId: number): Promise<string[]>;
  deleteThread(threadId: number): Promise<void>;
  createComment(input: CreateForumCommentInput): Promise<void>;
  deleteComment(commentId: number): Promise<void>;
  toggleUpvote(threadId: number, userId: string): Promise<void>;
  updateThread(input: UpdateForumThreadInput): Promise<boolean>;
  updateComment(input: UpdateForumCommentInput): Promise<boolean>;
}
