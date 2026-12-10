import type { ChatRealtime } from "@/interfaces/services/chat-realtime.interface";
import { createClient } from "@/lib/supabase/client";
import { SupabaseChatRealtime } from "@/lib/supabase/realtime/supabase-chat-realtime";

export function createChatRealtime(): ChatRealtime {
  return new SupabaseChatRealtime(createClient());
}
