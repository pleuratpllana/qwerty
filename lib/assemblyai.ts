import "server-only";
import type { ConversationMessage } from "@/types/conversation";

const MODEL = "qwen3.5-4b-32k-fast";
const SYSTEM_PROMPT = `You are a coding teacher helping someone learn programming through conversation.
Explain the idea in plain language. Use a small, concrete example when it helps.
Keep spoken answers to one or two short sentences. Describe code in words.
For an acronym, give just the expansion. For follow-ups, use the learner's earlier examples.
If asked to recall something the learner hasn't told you, say you don't know.`;

function getAssemblyAIConfig() {
  const apiKey = process.env.ASSEMBLY_API_KEY;
  const voiceId = process.env.ASSEMBLY_VOICE_ID;

  if (!apiKey || !voiceId) {
    throw new Error("AssemblyAI configuration is missing required environment variables.");
  }

  return { apiKey, voiceId };
}

// 1. Speech-to-text: the recording goes in, the transcript comes back in the same response.
export async function speechToText(audio: File): Promise<string> {
  const { apiKey } = getAssemblyAIConfig();
  const form = new FormData();
  const type = audio.type.split(";")[0] || "application/octet-stream";
  const extensionByType: Record<string, string> = {
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/webm": "webm",
  };
  const extension = extensionByType[type];
  form.append(
    "audio",
    new Blob([await audio.arrayBuffer()], { type }),
    extension ? `question.${extension}` : "question",
  );

  const response = await fetch("https://sync.assemblyai.com/v1/transcribe", {
    method: "POST",
    headers: { Authorization: apiKey, "X-AAI-Model": "universal-3-6-pro" },
    body: form,
  });
  if (!response.ok) {
    const responseBody = (await response.text()).slice(0, 500);
    const safeResponseBody = responseBody
      .replaceAll(apiKey, "[redacted]")
      .replace(/[\r\n]+/g, " ");
    throw new Error(
      `AssemblyAI speech-to-text request failed (${response.status})${safeResponseBody ? `: ${safeResponseBody}` : "."}`,
    );
  }

  const result = await response.json();
  return result.text.trim();
}

// 2. LLM Gateway: the conversation so far goes in, the next reply comes back.
export async function askLLM(messages: ConversationMessage[]): Promise<string> {
  const { apiKey } = getAssemblyAIConfig();
  const response = await fetch(
    "https://llm-gateway.assemblyai.com/v1/chat/completions",
    {
      method: "POST",
      headers: { Authorization: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 300,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      }),
    },
  );
  if (!response.ok)
    throw new Error(`AssemblyAI LLM Gateway request failed (${response.status}).`);

  const result = await response.json();
  return result.choices[0].message.content;
}

export async function textToSpeech(text: string): Promise<string> {
  const { apiKey, voiceId } = getAssemblyAIConfig();
  const response = await fetch("https://tts.us.assemblyai.com/v1/speech", {
    method: "POST",
    headers: { Authorization: apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model_id: "assemblyai-tts-1-1",
      text,
      voice_id: voiceId,
      container: "wav",
      stream: false,
    }),
  });
  if (!response.ok)
    throw new Error(`AssemblyAI text-to-speech request failed (${response.status}).`);
  return Buffer.from(await response.arrayBuffer()).toString("base64");
}

