import { chatHref } from "@/models/chat/chat.model";
import {
  myReportsPath,
  resolutionSummaries,
  type ReportResolution,
} from "@/models/reports/report.model";
import { videoCallHref } from "@/models/video/video-call.model";

export const notificationTypes = [
  "study_buddy_request",
  "study_buddy_accepted",
  "group_invite",
  "group_invite_accepted",
  "video_call_started",
  "video_call_invite",
  "report_resolved",
  "library_material_approved",
  "library_material_rejected",
  "library_material_archived",
  "storage_request_approved",
  "storage_request_rejected",
  "forum_content_hidden",
  "forum_content_removed",
  "forum_content_restored",
] as const;

export type NotificationType = (typeof notificationTypes)[number];

export interface AppNotification {
  readonly id: number;
  readonly type: NotificationType;
  readonly actorName: string;
  /** The group chat a group notification is about. */
  readonly conversationId: number | null;
  /** The call a video call notification links to. */
  readonly videoCallId: number | null;
  /** The decided report a report notification is about. */
  readonly report: {
    readonly label: string;
    readonly resolution: ReportResolution | null;
  } | null;
  /** The library material, storage request or forum post a decision is about. */
  readonly libraryMaterialId: number | null;
  readonly forumThreadId: number | null;
  /** Text for decision notifications: title, excerpt, reason, new quota. */
  readonly details: NotificationDetails;
  readonly read: boolean;
  readonly createdAt: string;
}

export interface NotificationDetails {
  readonly title?: string;
  readonly excerpt?: string;
  /** "post" or "comment" for forum moderation. */
  readonly kind?: string;
  readonly reason?: string;
  readonly requestedBytes?: number;
  readonly grantedQuotaBytes?: number;
}

function bytes(value: number | undefined): string {
  if (!value) return "";
  if (value >= 1024 ** 3) return `${(value / 1024 ** 3).toFixed(value % 1024 ** 3 === 0 ? 0 : 1)} GB`;

  return `${Math.round(value / 1024 ** 2)} MB`;
}

function quoted(text: string | undefined): string {
  return text ? ` “${text}”` : "";
}

function withReason(message: string, reason: string | undefined): string {
  return reason ? `${message} Reason: ${reason}` : message;
}

export interface NotificationSummary {
  readonly items: readonly AppNotification[];
  readonly unreadCount: number;
}

export const notificationRules = {
  recentLimit: 15,
  pollIntervalMs: 30_000,
} as const;

export function isNotificationType(value: string): value is NotificationType {
  return (notificationTypes as readonly string[]).includes(value);
}

export function notificationMessage(notification: AppNotification): string {
  switch (notification.type) {
    case "study_buddy_request":
      return `${notification.actorName} sent you a study buddy request.`;
    case "study_buddy_accepted":
      return `${notification.actorName} accepted your study buddy request.`;
    case "group_invite":
      return `${notification.actorName} invited you to a study group chat.`;
    case "group_invite_accepted":
      return `${notification.actorName} joined your study group chat.`;
    case "video_call_started":
      return `${notification.actorName} started a video call in your chat.`;
    case "video_call_invite":
      return `${notification.actorName} invited you to a video call.`;
    case "report_resolved": {
      const about = notification.report ? ` about ${notification.report.label}` : "";
      const outcome = notification.report?.resolution
        ? ` ${resolutionSummaries[notification.report.resolution]}`
        : "";

      return `Your report${about} was reviewed.${outcome}`;
    }
    case "library_material_approved":
      return `Your library material${quoted(notification.details.title)} was approved and published.`;
    case "library_material_rejected":
      return withReason(
        `Your library material${quoted(notification.details.title)} was rejected.`,
        notification.details.reason,
      );
    case "library_material_archived":
      return withReason(
        `Your library material${quoted(notification.details.title)} was archived and removed from the library.`,
        notification.details.reason,
      );
    case "storage_request_approved":
      return `Your additional storage request has been approved.${
        notification.details.grantedQuotaBytes
          ? ` Your quota is now ${bytes(notification.details.grantedQuotaBytes)}.`
          : ""
      }`;
    case "storage_request_rejected":
      return withReason(
        "Your additional storage request has been rejected.",
        notification.details.reason,
      );
    case "forum_content_hidden":
      return `An administrator hid your ${notification.details.kind ?? "post"}${quoted(notification.details.excerpt)}.`;
    case "forum_content_removed":
      return `An administrator removed your ${notification.details.kind ?? "post"}${quoted(notification.details.excerpt)}.`;
    case "forum_content_restored":
      return `Your ${notification.details.kind ?? "post"}${quoted(notification.details.excerpt)} was restored.`;
  }
}

export function notificationHref(notification: AppNotification): string {
  switch (notification.type) {
    case "study_buddy_request":
      return "/study-buddy?tab=requests";
    case "study_buddy_accepted":
      return "/study-buddy?tab=buddies";
    // Invitations are answered at the top of the chat list.
    case "group_invite":
      return "/chats";
    case "group_invite_accepted":
      return notification.conversationId === null ? "/chats" : chatHref(notification.conversationId);
    case "video_call_started":
    case "video_call_invite":
      return notification.videoCallId === null ? "/chats" : videoCallHref(notification.videoCallId);
    case "report_resolved":
      return myReportsPath;
    case "library_material_approved":
    case "library_material_rejected":
    case "library_material_archived":
      return notification.libraryMaterialId === null
        ? "/library?tab=mine"
        : `/library/${notification.libraryMaterialId}`;
    case "storage_request_approved":
    case "storage_request_rejected":
      return "/storage";
    case "forum_content_hidden":
    case "forum_content_removed":
    case "forum_content_restored":
      return "/forum?scope=mine";
  }
}

const dateFormatter = new Intl.DateTimeFormat("en-MY", {
  day: "numeric",
  month: "short",
});

export function formatNotificationTime(isoDate: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(isoDate)) / 60_000);

  if (minutes < 1) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} h ago`;
  }

  const days = Math.floor(hours / 24);

  return days < 7 ? `${days} d ago` : dateFormatter.format(new Date(isoDate));
}
