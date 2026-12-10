import type { AppNotification } from "@/models/notifications/notification.model";

export interface NotificationRepository {
  listRecent(limit: number): Promise<AppNotification[]>;
  countUnread(): Promise<number>;
  markAllRead(): Promise<void>;
}
