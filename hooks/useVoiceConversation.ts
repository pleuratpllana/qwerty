"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { notify } from "@/lib/notifications";
import type {
  ConversationMessage,
  ConversationDisplayMessage,
  ConversationStatus,
  ConversationSummary,
  RecordingQuota,
} from "@/types/conversation";

type ConversationResponse = {
  conversations?: ConversationSummary[];
  messages?: ConversationDisplayMessage[];
  error?: string;
};

function authHeaders(session: Session) {
  return { Authorization: `Bearer ${session.access_token}` };
}

function microphoneErrorMessage(cause: unknown) {
  if (cause instanceof DOMException) {
    switch (cause.name) {
      case "NotAllowedError":
      case "SecurityError":
        return "Microphone access was denied. Allow it in your browser’s site settings, then try again.";
      case "NotFoundError":
      case "DevicesNotFoundError":
        return "No microphone was found. Connect a microphone, then try again.";
      case "NotReadableError":
      case "TrackStartError":
        return "Your microphone is unavailable. Close other apps using it, then try again.";
    }
  }
  return "Could not access your microphone. Check your microphone and browser settings, then try again.";
}

function voiceRequestError(status: number, message?: string) {
  if (status === 400 && message === "Try speaking again.") {
    return "No speech was detected. Hold the button while speaking clearly, then release to send.";
  }
  if (status === 401) return "Your session expired. Sign in or continue as a guest again.";
  if (status === 429) return message ?? "You’ve reached today’s recording allowance.";
  if (status === 503) return "Your recording allowance is temporarily unavailable. Please try again shortly.";
  if (status >= 500) return "Could not process your recording right now. Please try again.";
  return message ?? "Could not generate a reply. Please try recording again.";
}

export function useVoiceConversation(session: Session) {
  const { user } = session;
  const isGuest = user.is_anonymous === true;
  const identityKey = `${user.id}:${isGuest ? "guest" : "account"}`;
  const [status, setStatus] = useState<ConversationStatus>("idle");
  const [messages, setMessages] = useState<ConversationDisplayMessage[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [quota, setQuota] = useState<RecordingQuota | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(true);
  const [quotaError, setQuotaError] = useState(false);
  const [isLoadingConversation, setIsLoadingConversation] = useState(false);

  const recorder = useRef<MediaRecorder | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const playerObjectUrl = useRef<string | null>(null);
  const recordingRequested = useRef(false);
  const recordingAttempt = useRef(0);
  const initialized = useRef(false);
  const conversationRequest = useRef(0);
  const quotaRequest = useRef(0);

  const refreshQuota = useCallback(async () => {
    const requestId = ++quotaRequest.current;
    setQuotaLoading(true);
    try {
      const response = await fetch("/api/quota", { headers: authHeaders(session), cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.quota) throw new Error(result.error ?? "Could not load today's recording allowance.");
      if (requestId !== quotaRequest.current) return;
      setQuota(result.quota as RecordingQuota);
      setQuotaError(false);
    } catch (cause) {
      if (requestId === quotaRequest.current) setQuotaError(true);
      throw cause;
    } finally {
      if (requestId === quotaRequest.current) setQuotaLoading(false);
    }
  }, [session]);

  const loadConversationList = useCallback(async () => {
    if (isGuest) {
      setConversations([]);
      return [];
    }
    const response = await fetch("/api/conversations", {
      headers: authHeaders(session),
      cache: "no-store",
    });
    const result = await response.json() as ConversationResponse;
    if (!response.ok) throw new Error(result.error ?? "Could not load your conversations.");
    const list = result.conversations ?? [];
    setConversations(list);
    return list;
  }, [isGuest, session]);

  const loadConversation = useCallback(async (conversationId: string) => {
    const requestId = ++conversationRequest.current;
    setIsLoadingConversation(true);
    try {
      const response = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}`, {
        headers: authHeaders(session),
        cache: "no-store",
      });
      const result = await response.json() as ConversationResponse;
      if (!response.ok) throw new Error(result.error ?? "Could not open this conversation.");
      if (requestId !== conversationRequest.current) return;
      setActiveConversationId(conversationId);
      setMessages(result.messages ?? []);
    } finally {
      if (requestId === conversationRequest.current) setIsLoadingConversation(false);
    }
  }, [session]);

  useEffect(() => () => {
    recordingRequested.current = false;
    recordingAttempt.current += 1;
    const mic = recorder.current;
    if (mic) {
      mic.onstop = null;
      if (mic.state !== "inactive") mic.stop();
      mic.stream.getTracks().forEach((track) => track.stop());
    }
    player.current?.pause();
    if (playerObjectUrl.current) URL.revokeObjectURL(playerObjectUrl.current);
  }, []);

  useEffect(() => {
    const refresh = () => {
      void refreshQuota().catch(() => {});
    };
    let timeout: number;
    const scheduleReset = () => {
      const nextMidnight = new Date();
      nextMidnight.setUTCHours(24, 0, 0, 0);
      timeout = window.setTimeout(() => {
        refresh();
        scheduleReset();
      }, nextMidnight.getTime() - Date.now() + 1000);
    };
    scheduleReset();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [refreshQuota]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        void refreshQuota().catch(() => {});
        const list = await loadConversationList();
        if (cancelled) return;
        if (!initialized.current && !isGuest && list.length > 0) await loadConversation(list[0].id);
        initialized.current = true;
        if (cancelled) return;
      } catch (cause) {
        if (!cancelled) notify.error(cause instanceof Error ? cause.message : "Could not restore your account data.");
      }
    })();

    return () => { cancelled = true; };
  // A new access token also refreshes the server-scoped requests.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identityKey, session.access_token]);

  async function startNewConversation() {
    conversationRequest.current++;
    setIsLoadingConversation(false);
    setActiveConversationId(null);
    setMessages([]);
  }

  async function deleteConversation(conversationId: string) {
    let deleted = false;
    try {
      const response = await fetch("/api/conversations", {
        method: "DELETE",
        headers: { ...authHeaders(session), "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not delete this conversation.");
      deleted = true;
      notify.success("Conversation deleted.");

      const list = await loadConversationList();
      if (activeConversationId === conversationId) {
        if (list[0]) await loadConversation(list[0].id);
        else await startNewConversation();
      }
    } catch (cause) {
      if (deleted) notify.warning("Conversation deleted, but the conversation view could not be refreshed.");
      else notify.error(cause instanceof Error ? cause.message : "Could not delete this conversation.");
    }
  }

  async function selectConversation(conversationId: string) {
    try {
      await loadConversation(conversationId);
    } catch (cause) {
      notify.error(cause instanceof Error ? cause.message : "Could not open this conversation.");
    }
  }

  async function deleteRecording(recordingId: string) {
    let deleted = false;
    try {
      const response = await fetch(`/api/recordings/${encodeURIComponent(recordingId)}`, {
        method: "DELETE",
        headers: authHeaders(session),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not delete this recording.");
      deleted = true;
      notify.success("Recording deleted.");
      if (activeConversationId) await loadConversation(activeConversationId);
      await loadConversationList();
    } catch (cause) {
      if (deleted) notify.warning("Recording deleted, but the conversation view could not be refreshed.");
      else notify.error(cause instanceof Error ? cause.message : "Could not delete this recording.");
    }
  }

  async function startListening() {
    if (recordingRequested.current || status === "listening" || status === "thinking") return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      return notify.error("Microphone recording is not supported in this browser.");
    }
    if (!quota) return notify.error("Your recording allowance is still being checked.");
    if (quota.remaining <= 0) {
      notify.warning("You have used today's recording allowance. It resets at midnight UTC.");
      return;
    }
    recordingRequested.current = true;
    const attempt = ++recordingAttempt.current;
    player.current?.pause();
    if (playerObjectUrl.current) URL.revokeObjectURL(playerObjectUrl.current);
    playerObjectUrl.current = null;

    let microphoneError: unknown;
    const stream = await navigator.mediaDevices
      .getUserMedia({ audio: true })
      .catch((cause: unknown) => {
        microphoneError = cause;
        return null;
      });
    if (!recordingRequested.current || attempt !== recordingAttempt.current) {
      stream?.getTracks().forEach((track) => track.stop());
      return;
    }

    if (!stream) {
      recordingRequested.current = false;
      setStatus("idle");
      return notify.error(microphoneErrorMessage(microphoneError));
    }

    const chunks: Blob[] = [];
    let mic: MediaRecorder;
    try {
      mic = new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      recordingRequested.current = false;
      setStatus("idle");
      return notify.error("This browser could not start microphone recording.");
    }

    mic.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    mic.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (recorder.current !== mic) return;
      recordingRequested.current = false;
      recorder.current = null;

      const recording = new Blob(chunks, { type: mic.mimeType || chunks[0]?.type || "" });
      if (!recording.size) {
        setStatus("idle");
        notify.error("No audio was captured. Hold the button while speaking, then release it.");
        return;
      }

      setStatus("thinking");
      void sendToAgent(recording);
    };

    try {
      mic.start();
      recorder.current = mic;
      setStatus("listening");
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      recordingRequested.current = false;
      setStatus("idle");
      notify.error("This browser could not start microphone recording.");
    }
  }

  function stopListening() {
    if (!recordingRequested.current) return;
    recordingRequested.current = false;
    recordingAttempt.current += 1;

    const currentRecorder = recorder.current;
    if (!currentRecorder || currentRecorder.state === "inactive") {
      recorder.current = null;
      setStatus("idle");
      return;
    }

    setStatus("thinking");
    currentRecorder.stop();
  }

  async function playSpeech(audioSrc: string, manageStatus = true) {
    player.current?.pause();
    if (playerObjectUrl.current) URL.revokeObjectURL(playerObjectUrl.current);
    playerObjectUrl.current = null;

    let source = audioSrc;
    if (audioSrc.startsWith("/api/recordings/")) {
      const response = await fetch(audioSrc, { headers: authHeaders(session) });
      if (!response.ok) throw new Error("Could not load the saved audio.");
      source = URL.createObjectURL(await response.blob());
      playerObjectUrl.current = source;
    }

    player.current = new Audio(source);
    player.current.onended = () => {
      if (manageStatus) setStatus("idle");
      if (playerObjectUrl.current) URL.revokeObjectURL(playerObjectUrl.current);
      playerObjectUrl.current = null;
    };
    await player.current.play();
    if (manageStatus) setStatus("speaking");
  }

  async function replaySpeech(audioSrc: string) {
    const manageStatus = status !== "listening" && status !== "thinking";
    try {
      await playSpeech(audioSrc, manageStatus);
    } catch {
      notify.error("Could not play this response. Please try again.");
      if (manageStatus) setStatus("idle");
    }
  }

  async function sendToAgent(audio: Blob) {
    const form = new FormData();
    form.append("audio", audio, "question");
    form.append("conversation_id", activeConversationId ?? "");
    if (isGuest) {
      const history = messages.map(({ role, content }): ConversationMessage => ({ role, content }));
      form.append("history", JSON.stringify(history));
    }

    let receivedQuota = false;
    try {
      const response = await fetch("/api/talk", {
        method: "POST",
        headers: authHeaders(session),
        body: form,
      });
      const data = await response.json();
      if (data.quota) {
        receivedQuota = true;
        quotaRequest.current++;
        setQuota(data.quota as RecordingQuota);
        setQuotaError(false);
        setQuotaLoading(false);
      }
      if (!response.ok) {
        const allowanceNote = data.quota?.allowed === true
          ? " This attempt used one recording from today’s allowance."
          : "";
        throw new Error(voiceRequestError(response.status, data.error) + allowanceNote);
      }

      const turn: ConversationDisplayMessage[] = [
        { role: "user", content: data.question },
      ];
      const audioSrc = data.speech
        ? `data:audio/wav;base64,${data.speech}`
        : undefined;
      if (data.answer) {
        turn.push({
          role: "assistant",
          content: data.answer,
          audioSrc: data.recordingId
            ? `/api/recordings/${data.recordingId}/audio`
            : audioSrc,
          recordingId: data.recordingId,
        });
      }
      setMessages((previous) => [...previous, ...turn]);

      if (data.conversationId) {
        setActiveConversationId(data.conversationId);
        if (!isGuest) void loadConversationList().catch(() => notify.warning("Your reply is ready, but the conversation list could not be refreshed."));
      }

      if (!audioSrc) {
        setStatus("idle");
        return;
      }

      try {
        await playSpeech(audioSrc);
      } catch {
        notify.info("Your reply is ready. Use the replay button to hear it.");
        setStatus("idle");
      }
    } catch (cause) {
      if (!receivedQuota) void refreshQuota().catch(() => {});
      notify.error(cause instanceof TypeError
        ? "Could not reach Qwerty. Your allowance may have been used. Check your connection before recording again."
        : cause instanceof Error ? cause.message : "Could not process your recording. Please try again.");
      setStatus("idle");
    }
  }

  return {
    status,
    messages,
    conversations,
    activeConversationId,
    isLoadingConversation,
    quota,
    quotaLoading,
    quotaError,
    isGuest,
    refreshQuota,
    startNewConversation,
    selectConversation,
    deleteConversation,
    deleteRecording,
    startListening,
    stopListening,
    replaySpeech,
  };
}
