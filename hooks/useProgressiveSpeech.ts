"use client";

import { useEffect, useRef } from "react";

export function useProgressiveSpeech() {
  const context = useRef<AudioContext | null>(null);
  const sources = useRef(new Set<AudioBufferSourceNode>());
  const nextTime = useRef(0);
  const finishWaiter = useRef<(() => void) | null>(null);
  const generation = useRef(0);

  function prepare() {
    try {
      const AudioContextClass = window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      context.current ??= new AudioContextClass();
      if (context.current.state === "suspended") void context.current.resume().catch(() => {});
    } catch {
      // The regular replay control remains available when Web Audio is unavailable.
    }
  }

  function stop() {
    generation.current++;
    for (const source of sources.current) {
      source.onended = null;
      try { source.stop(); } catch {}
      source.disconnect();
    }
    sources.current.clear();
    nextTime.current = 0;
    finishWaiter.current?.();
    finishWaiter.current = null;
  }

  async function enqueue(speech: string) {
    const audio = context.current;
    const current = generation.current;
    if (!audio || audio.state !== "running") return false;
    try {
      const bytes = Uint8Array.from(atob(speech), (character) => character.charCodeAt(0));
      const buffer = await audio.decodeAudioData(bytes.buffer);
      if (current !== generation.current) return false;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.destination);
      const start = Math.max(audio.currentTime + 0.04, nextTime.current);
      nextTime.current = start + buffer.duration;
      sources.current.add(source);
      source.onended = () => {
        source.disconnect();
        sources.current.delete(source);
        if (!sources.current.size) {
          finishWaiter.current?.();
          finishWaiter.current = null;
        }
      };
      source.start(start);
      return true;
    } catch {
      return false;
    }
  }

  function finish() {
    if (!sources.current.size) return Promise.resolve();
    return new Promise<void>((resolve) => { finishWaiter.current = resolve; });
  }

  useEffect(() => () => {
    generation.current++;
    for (const source of sources.current) {
      source.onended = null;
      try { source.stop(); } catch {}
      source.disconnect();
    }
    sources.current.clear();
    void context.current?.close().catch(() => {});
    context.current = null;
    finishWaiter.current?.();
  }, []);

  return { prepare, enqueue, finish, stop };
}
