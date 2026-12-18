import {
  askLLM,
  speechToText,
  textToSpeech,
  streamSpokenReply,
} from "@/lib/assemblyai";
import { getAuthenticatedSupabase } from "@/lib/supabase/server";
import type { ConversationMessage, RecordingQuota } from "@/types/conversation";

const STORAGE_BUCKET = "replylark-recordings";

function readGuestHistory(value: FormDataEntryValue | null): ConversationMessage[] {
  if (!value) return [];
  const parsed: unknown = JSON.parse(String(value));
  if (!Array.isArray(parsed)) throw new Error("Conversation history is invalid.");
  return parsed.slice(-20).flatMap((message): ConversationMessage[] => {
    if (
      !message ||
      typeof message !== "object" ||
      !("role" in message) ||
      !("content" in message) ||
      (message.role !== "user" && message.role !== "assistant") ||
      typeof message.content !== "string"
    ) return [];
    return [{ role: message.role, content: message.content.slice(0, 2000) }];
  });
}

function extensionForAudio(type: string) {
  const normalized = type.split(";")[0];
  const extensions: Record<string, string> = {
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/webm": "webm",
  };
  return extensions[normalized] ?? "bin";
}

async function processTalk(request: Request, emit?: (event: Record<string, unknown>) => void, signal = request.signal) {
  const identity = await getAuthenticatedSupabase(request);
  if (!identity) {
    return Response.json({ error: "Your session expired. Sign in or continue as a guest again." }, { status: 401 });
  }

  const { supabase, user, isGuest } = identity;
  const uploadedPaths: string[] = [];
  let createdConversationId: string | null = null;
  let quota: (RecordingQuota & { allowed: boolean }) | undefined;

  try {
    const form = await request.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File) || audio.size === 0) {
      return Response.json({ error: "Record a question first." }, { status: 400 });
    }

    const requestedConversationId = String(form.get("conversation_id") ?? "");
    let conversationId = !isGuest && requestedConversationId ? requestedConversationId : null;
    if (conversationId) {
      const { data: existing, error } = await supabase
        .from("conversations")
        .select("id")
        .eq("id", conversationId)
        .maybeSingle();
      if (error) throw error;
      if (!existing) return Response.json({ error: "That conversation was not found." }, { status: 404 });
    }

    const { data: quotaRows, error: quotaError } = await supabase.rpc("consume_daily_recording");
    if (quotaError) {
      console.error("Daily recording quota check failed.", quotaError.message);
      return Response.json({ error: "Recording limits are not available yet. Apply the Supabase database migration and try again." }, { status: 503 });
    }
    quota = Array.isArray(quotaRows) ? quotaRows[0] : quotaRows;
    if (!quota?.allowed) {
      return Response.json({ error: "You have used today's recording allowance. It resets at midnight UTC.", quota }, { status: 429 });
    }

    const question = await speechToText(audio, signal);
    if (!question) {
      return Response.json({ error: "Try speaking again.", quota }, { status: 400 });
    }

    let history: ConversationMessage[];
    if (isGuest) {
      history = readGuestHistory(form.get("history"));
    } else if (conversationId) {
      const { data: priorRecordings, error } = await supabase
        .from("recordings")
        .select("user_text, assistant_text")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(20);
      if (error) throw error;
      history = (priorRecordings ?? []).slice().reverse().flatMap((recording) => [
        { role: "user" as const, content: recording.user_text },
        { role: "assistant" as const, content: recording.assistant_text },
      ]);
    } else {
      history = [];
    }

    emit?.({ type: "question", question });
    const context: ConversationMessage[] = [...history, { role: "user", content: question }];
    const reply = emit
      ? await streamSpokenReply(context, (text) => emit({ type: "text", text }), (speech) => emit({ type: "audio", speech }), signal)
      : await askLLM(context, signal).then(async (answer) => ({ answer, speech: await textToSpeech(answer, signal) }));
    const { answer, speech } = reply;

    signal.throwIfAborted();
    if (isGuest) {
      return Response.json({ question, answer, speech, quota });
    }

    if (!conversationId) {
      const title = question.trim().replace(/\s+/g, " ").slice(0, 72) || "New topic";
      const { data: conversation, error } = await supabase
        .from("conversations")
        .insert({ user_id: user.id, title })
        .select("id")
        .single();
      if (error) throw error;
      conversationId = conversation.id;
      createdConversationId = conversation.id;
    }

    const recordingId = crypto.randomUUID();
    const audioType = audio.type.split(";")[0] || "application/octet-stream";
    const inputPath = `${user.id}/${conversationId}/${recordingId}-input.${extensionForAudio(audio.type)}`;
    const outputPath = `${user.id}/${conversationId}/${recordingId}-reply.wav`;
    const inputBytes = new Uint8Array(await audio.arrayBuffer());
    const outputBytes = Uint8Array.from(Buffer.from(speech, "base64"));

    const { error: inputUploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(inputPath, inputBytes, { contentType: audioType, upsert: false });
    if (inputUploadError) throw inputUploadError;
    uploadedPaths.push(inputPath);
    signal.throwIfAborted();

    const { error: outputUploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(outputPath, outputBytes, { contentType: "audio/wav", upsert: false });
    if (outputUploadError) throw outputUploadError;
    uploadedPaths.push(outputPath);
    signal.throwIfAborted();

    const { error: recordingError } = await supabase.from("recordings").insert({
      id: recordingId,
      user_id: user.id,
      conversation_id: conversationId,
      user_text: question,
      assistant_text: answer,
      input_object_path: inputPath,
      output_object_path: outputPath,
    });
    if (recordingError) throw recordingError;

    return Response.json({ question, answer, speech, quota, conversationId, recordingId });
  } catch (error) {
    try {
      if (uploadedPaths.length > 0) {
        const { error: cleanupError } = await supabase.storage.from(STORAGE_BUCKET).remove(uploadedPaths);
        if (cleanupError) console.error("Could not remove incomplete recording uploads.", cleanupError.message);
      }
      if (createdConversationId) {
        await supabase.from("conversations").delete().eq("id", createdConversationId);
      }
    } catch (cleanupError) {
      console.error("Could not clean up incomplete recording data.", cleanupError);
    }
    console.error(error);
    return Response.json({
      error: "Could not generate or save this reply. Please try again.",
      ...(quota ? { quota } : {}),
    }, { status: 502 });
  }
}


export async function POST(request: Request) {
  if (!request.headers.get("accept")?.includes("application/x-ndjson")) {
    return processTalk(request);
  }

  const abort = new AbortController();
  const onAbort = () => abort.abort();
  request.signal.addEventListener("abort", onAbort, { once: true });
  const encoder = new TextEncoder();
  let closed = false;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const emit = (event: Record<string, unknown>) => {
        if (!closed && !abort.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      void (async () => {
        try {
          const response = await processTalk(request, emit, abort.signal);
          const result = await response.json();
          if (response.ok) emit({ type: "done", result });
          else emit({ type: "error", status: response.status, ...result });
        } catch {
          emit({ type: "error", status: 502, error: "Could not process your recording. Please try again." });
        } finally {
          request.signal.removeEventListener("abort", onAbort);
          if (!closed) {
            closed = true;
            controller.close();
          }
        }
      })();
    },
    cancel() {
      closed = true;
      abort.abort();
      request.signal.removeEventListener("abort", onAbort);
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
