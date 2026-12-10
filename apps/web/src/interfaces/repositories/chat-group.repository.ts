import type {
  ChatGroupCommand,
  ChatGroupInvite,
  ChatGroupMember,
} from "@/models/chat/chat.model";

export interface ChatGroupRepository {
  create(
    title: string,
    inviteeIds: readonly string[],
  ): Promise<{ readonly outcome: string; readonly groupId: number | null }>;
  listInvites(): Promise<ChatGroupInvite[]>;
  respondToInvite(
    inviteId: number,
    accept: boolean,
  ): Promise<{ readonly outcome: string; readonly groupId: number | null }>;
  listMembers(groupId: number): Promise<ChatGroupMember[]>;
  run(groupId: number, command: ChatGroupCommand): Promise<string>;
}
