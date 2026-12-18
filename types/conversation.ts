export type ConversationRole = "user" | "assistant";

export type ConversationMessage = {
  role: ConversationRole;
  content: string;
};

export type ConversationDisplayMessage = ConversationMessage & {
  audioSrc?: string;
  recordingId?: string;
};

export type ConversationSummary = {
  id: string;
  title: string;
  updated_at: string;
  recording_count: number;
};

export type RecordingQuota = {
  daily_limit: number;
  used_count: number;
  remaining: number;
  reset_date: string;
  is_guest: boolean;
};

export type ConversationStatus = "idle" | "listening" | "thinking" | "generating" | "speaking";
