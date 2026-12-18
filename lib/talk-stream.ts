export type TalkResult = {
  question: string;
  answer: string;
  speech?: string;
  quota?: unknown;
  conversationId?: string;
  recordingId?: string;
};

export type TalkEvent =
  | { type: "question"; question: string }
  | { type: "text"; text: string }
  | { type: "audio"; speech: string }
  | { type: "done"; result: TalkResult }
  | { type: "error"; status: number; error?: string; quota?: { allowed?: boolean } };

export async function readTalkStream(response: Response, onEvent: (event: TalkEvent) => Promise<void>) {
  if (!response.body) throw new Error("The response stream is unavailable.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (line.trim()) await onEvent(JSON.parse(line) as TalkEvent);
      }
      if (done) break;
    }
    if (pending.trim()) await onEvent(JSON.parse(pending) as TalkEvent);
  } finally {
    await reader.cancel().catch(() => {});
  }
}
