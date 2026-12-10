import type { ChatMessageEvent, ChatReceiptEvent } from "@/models/chat/chat.model";

export interface ChatInboxHandlers {
  onMessageInserted(event: ChatMessageEvent): void;
  onMessageUpdated(event: ChatMessageEvent): void;
  onReceipt(event: ChatReceiptEvent): void;
  onReconnected(): void;
}

export interface ChatTypingChannel {
  sendTyping(userId: string): void;
  leave(): void;
}

export interface ChatRealtime {
  watchInbox(handlers: ChatInboxHandlers): () => void;
  joinConversation(
    conversationId: number,
    onTyping: (userId: string) => void,
  ): ChatTypingChannel;
}
