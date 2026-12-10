import type { ComponentType, ReactNode } from "react";

import type { CallShareMessage } from "@/models/video/video-call.model";

export interface VideoRoomService {
  readonly serverUrl: string | null;
  participantIdentities(room: string): Promise<string[]>;
  roomIsOpen(room: string): Promise<boolean>;
  prepareRoom(room: string, maxParticipants: number): Promise<void>;
  createJoinToken(input: {
    readonly room: string;
    readonly identity: string;
    readonly name: string;
  }): Promise<string>;
}

export interface CallChannel {
  send(message: CallShareMessage): void;
  subscribe(handler: (message: unknown, fromIdentity: string) => void): () => void;
  onParticipantJoined(handler: (identity: string) => void): () => void;
  onConnected(handler: () => void): () => void;
  isConnected(identity: string): boolean;
}

export interface VideoCallRoomProps {
  readonly serverUrl: string;
  readonly token: string;
  readonly onLeave: () => void;
  readonly renderStage: (channel: CallChannel) => ReactNode;
}

export type VideoCallRoom = ComponentType<VideoCallRoomProps>;
