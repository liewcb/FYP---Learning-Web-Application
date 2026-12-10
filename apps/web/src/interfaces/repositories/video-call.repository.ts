import type { CallShareRecord, VideoCall } from "@/models/video/video-call.model";

export interface VideoCallRepository {
  open(
    conversationId: number,
    start: boolean,
  ): Promise<{ readonly outcome: string; readonly callId: number | null }>;
  find(callId: number): Promise<VideoCall | null>;
  invite(callId: number, studentId: string): Promise<string>;
  end(callId: number): Promise<void>;
  startShare(
    callId: number,
    documentId: number,
  ): Promise<{ readonly outcome: string; readonly shareId: number | null }>;
  stopShare(callId: number, presenterGone: boolean): Promise<string>;
  findShare(callId: number): Promise<CallShareRecord | null>;
}
