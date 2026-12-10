import type { ChatKind } from "@/models/chat/chat.model";

export const videoCallRules = {
  maxParticipants: 5,
  tokenTtl: "10m",
  abandonedAfterMs: 60_000,
  emptyRoomTimeoutSeconds: 120,
} as const;

export interface VideoCall {
  readonly id: number;
  readonly conversationId: number;
  readonly kind: ChatKind;
  readonly title: string;
  readonly startedByName: string;
  readonly startedAt: string;
  readonly endedAt: string | null;
  readonly canJoin: boolean;
  readonly canInvite: boolean;
  readonly isChatMember: boolean;
  readonly partyIds: readonly string[];
  readonly invitedNames: readonly string[];
}

export interface VideoCallContact {
  readonly id: string;
  readonly fullName: string;
  readonly initials: string;
  readonly avatarUrl: string | null;
  readonly academicLine: string | null;
}

export type SharedDocumentKind = "pdf" | "docx";

export interface CallShare {
  readonly id: number;
  readonly sharerId: string;
  readonly sharerName: string;
  readonly title: string;
  readonly fileName: string;
  readonly kind: SharedDocumentKind;
  readonly sizeBytes: number;
  readonly fileHref: string;
}

export interface CallShareRecord extends Omit<CallShare, "fileHref"> {
  readonly storagePath: string;
}

export interface PresentableDocument {
  readonly id: number;
  readonly title: string;
  readonly fileName: string;
  readonly kind: SharedDocumentKind;
  readonly sizeBytes: number;
}

export interface CallShareState {
  readonly share?: CallShare | null;
  readonly error?: string;
}

export type CallShareMessage =
  | {
      readonly type: "position";
      readonly shareId: number;
      readonly page: number;
      readonly scroll: number;
    }
  | { readonly type: "changed" }
  | { readonly type: "sync_request" };

export const callShareRules = {
  topic: "shared-document",
  scrollThrottleMs: 150,
  heartbeatMs: 5_000,
  pollMs: 15_000,
  minZoom: 0.5,
  maxZoom: 3,
  zoomStep: 0.25,
} as const;

export type VideoCallPageState =
  | {
      readonly status: "ready";
      readonly call: VideoCall;
      readonly viewerId: string;
      readonly serverUrl: string;
      readonly token: string;
      readonly contacts: readonly VideoCallContact[];
      readonly share: CallShare | null;
      readonly documents: readonly PresentableDocument[];
    }
  | {
      readonly status: "ended" | "full" | "not_found" | "unavailable";
      readonly call: VideoCall | null;
    };

export interface VideoCallOpenState {
  readonly callId?: number;
  readonly error?: string;
}

export interface VideoCallInviteState {
  readonly notice?: string;
  readonly error?: string;
}

export function videoRoomName(callId: number): string {
  return `call-${callId}`;
}

export function videoCallHref(callId: number): string {
  return `/calls/${callId}`;
}

export function callShareFileHref(callId: number, shareId: number): string {
  return `/calls/${callId}/shared/${shareId}`;
}

export function sharedDocumentKind(mimeType: string): SharedDocumentKind {
  return mimeType === "application/pdf" ? "pdf" : "docx";
}

function isFraction(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

export function parseCallShareMessage(value: unknown): CallShareMessage | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const message = value as Record<string, unknown>;

  switch (message.type) {
    case "position":
      return Number.isSafeInteger(message.shareId) &&
        Number.isSafeInteger(message.page) &&
        (message.page as number) >= 1 &&
        isFraction(message.scroll)
        ? {
            type: "position",
            shareId: message.shareId as number,
            page: message.page as number,
            scroll: message.scroll as number,
          }
        : null;
    case "changed":
    case "sync_request":
      return { type: message.type };
    default:
      return null;
  }
}

export function clampZoom(zoom: number): number {
  return Math.min(callShareRules.maxZoom, Math.max(callShareRules.minZoom, zoom));
}

export function startShareError(outcome: string): string | null {
  switch (outcome) {
    case "shared":
      return null;
    case "not_allowed":
      return "You can only present in a call you are part of.";
    case "not_found":
      return "That document could not be found in My Documents.";
    case "rate_limited":
      return "You are changing documents too quickly. Wait a moment and try again.";
    case "unauthenticated":
      return "Your session expired. Sign in and try again.";
    default:
      return "The document could not be presented. Please try again.";
  }
}

export function isAbandoned(call: Pick<VideoCall, "startedAt">, roomOpen: boolean, now: number): boolean {
  return !roomOpen && now - Date.parse(call.startedAt) > videoCallRules.abandonedAfterMs;
}

export function openCallError(outcome: string): string | null {
  switch (outcome) {
    case "started":
    case "joined":
      return null;
    case "none":
      return "This call has ended.";
    case "not_allowed":
      return "You cannot start a call in this chat.";
    case "rate_limited":
      return "You have started several calls recently. Wait a while and try again.";
    case "unauthenticated":
      return "Your session expired. Sign in and try again.";
    default:
      return "The call could not be opened. Please try again.";
  }
}

export function inviteCallError(outcome: string): string | null {
  switch (outcome) {
    case "invited":
      return null;
    case "ended":
    case "not_found":
      return "This call has ended.";
    case "not_allowed":
      return "Only members of this chat can invite people to the call.";
    case "not_buddies":
      return "You can only invite your own study buddies.";
    case "already_in":
      return "This student can already join the call.";
    case "full":
      return `Calls can have up to ${videoCallRules.maxParticipants} people.`;
    case "unauthenticated":
      return "Your session expired. Sign in and try again.";
    default:
      return "The invitation could not be sent. Please try again.";
  }
}
