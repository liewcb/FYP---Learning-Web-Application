import type {
  ChatDeleteOutcome,
  ChatMessageRecord,
  ChatReportOutcome,
  ChatReportReason,
  ChatSearchResult,
  ChatSendOutcome,
  ChatSettingAction,
  ChatSummary,
  SendChatMessageInput,
} from "@/models/chat/chat.model";

export interface ListChatMessagesOptions {
  readonly limit: number;
  readonly beforeId?: number;
  readonly afterId?: number;
  readonly fromId?: number;
  readonly clearedAt?: string | null;
}

export interface ChatRepository {
  openDirectChat(studentId: string): Promise<number | null>;
  listConversations(): Promise<ChatSummary[]>;
  findConversation(conversationId: number): Promise<ChatSummary | null>;
  listMessages(conversationId: number, options: ListChatMessagesOptions): Promise<ChatMessageRecord[]>;
  findMessage(messageId: number): Promise<ChatMessageRecord | null>;
  listAttachments(
    conversationId: number,
    options: { readonly limit: number; readonly clearedAt: string | null },
  ): Promise<ChatMessageRecord[]>;
  searchMessages(
    conversationId: number,
    query: string,
    options: { readonly limit: number; readonly clearedAt: string | null },
  ): Promise<ChatSearchResult[]>;
  sendMessage(
    input: SendChatMessageInput,
  ): Promise<{ readonly outcome: ChatSendOutcome; readonly messageId: number | null }>;
  deleteMessage(
    messageId: number,
  ): Promise<{ readonly outcome: ChatDeleteOutcome; readonly removedPath: string | null }>;
  markRead(conversationId: number): Promise<void>;
  syncInbox(): Promise<number>;
  applySetting(conversationId: number, action: ChatSettingAction): Promise<string>;
  report(input: {
    readonly conversationId: number;
    readonly reason: ChatReportReason;
    readonly details: string | null;
    readonly block: boolean;
  }): Promise<ChatReportOutcome>;
  findProfile(conversationId: number): Promise<{
    readonly bio: string | null;
    readonly interests: readonly string[];
    readonly memberSince: string | null;
  } | null>;
}
