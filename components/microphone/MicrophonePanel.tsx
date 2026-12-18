import { useEffect, useRef, useSyncExternalStore } from "react";
import type { MicrophonePermission } from "@/hooks/useMicrophonePermission";
import type { KeyboardEvent, PointerEvent } from "react";
import { AnimatePresence, LazyMotion, domMax, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { Mic } from "lucide-react";
import type { ConversationStatus } from "@/types/conversation";
import Panel from "@/components/ui/Panel";
import StatusPill from "@/components/ui/StatusPill";

type MicrophonePanelProps = {
  status: ConversationStatus;
  disabled?: boolean;
  onPressStart: () => void;
  onPressEnd: () => void;
  onPressCancel: () => void;
  permission: MicrophonePermission;
  onEnableMicrophone: () => void;
};

function subscribeCoarsePointer(listener: () => void) {
  const query = window.matchMedia("(pointer: coarse)");
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

function isCoarsePointer() { return window.matchMedia("(pointer: coarse)").matches; }
function serverPointer() { return false; }

const LABELS = {
  idle: "Press and hold to talk",
  listening: "Release to finish recording",
  thinking: "Processing your question…",
  generating: "Generating your reply…",
  speaking: "Press and hold to interrupt",
};

export default function MicrophonePanel({
  status,
  disabled = false,
  onPressStart,
  onPressEnd,
  onPressCancel,
  permission,
  onEnableMicrophone,
}: MicrophonePanelProps) {
  const coarsePointer = useSyncExternalStore(subscribeCoarsePointer, isCoarsePointer, serverPointer);
  const needsPermission = coarsePointer && permission !== "granted" && permission !== "remembered";
  const pressActive = useRef(false);
  const activePointerId = useRef<number | null>(null);
  const activeKey = useRef<string | null>(null);
  const reduceMotion = useReducedMotion();
  const isRecording = status === "listening";

  function beginPress() {
    if (
      pressActive.current ||
      status === "listening" ||
      (status === "thinking" || status === "generating")
    ) {
      return false;
    }

    pressActive.current = true;
    onPressStart();
    return true;
  }

  function endPress(cancel = false) {
    if (!pressActive.current) return;

    pressActive.current = false;
    activePointerId.current = null;
    activeKey.current = null;
    if (cancel) onPressCancel();
    else onPressEnd();
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      status === "listening" ||
      (status === "thinking" || status === "generating") ||
      pressActive.current
    ) {
      return;
    }

    event.preventDefault();
    activePointerId.current = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      activePointerId.current = null;
      return;
    }
    beginPress();
  }

  function handlePointerRelease(event: PointerEvent<HTMLButtonElement>) {
    if (activePointerId.current === event.pointerId) endPress();
  }

  function handlePointerCancel(event: PointerEvent<HTMLButtonElement>) {
    if (activePointerId.current === event.pointerId) endPress(true);
  }

  useEffect(() => {
    const cancel = () => {
      if (!pressActive.current) return;
      pressActive.current = false;
      activePointerId.current = null;
      activeKey.current = null;
      onPressCancel();
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") cancel(); };
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [onPressCancel]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (
      (event.key !== " " && event.key !== "Enter") ||
      event.repeat ||
      !beginPress()
    ) {
      return;
    }

    event.preventDefault();
    activeKey.current = event.key;
  }

  function handleKeyUp(event: KeyboardEvent<HTMLButtonElement>) {
    if (activeKey.current !== event.key) return;
    event.preventDefault();
    endPress();
  }

  function handleBlur() {
    if (activeKey.current) endPress(true);
  }

  return (
    <LazyMotion features={domMax}>
      <Panel
        className="microphone-panel"
        aria-label="Microphone"
        data-status={status}
      >
      <div className="microphone-visual signal-grid">
        <div className="microphone-visual-heading">
          <h2 className="panel-title"><Mic aria-hidden="true" />Microphone</h2>
          <StatusPill className="microphone-status">
            {status !== "idle" ? status : permission === "granted" ? "Ready" : permission === "remembered" ? "Previously enabled" : permission === "requesting" ? "Requesting" : permission === "denied" ? "Blocked" : permission === "unavailable" ? "Unavailable" : "Permission needed"}
          </StatusPill>
        </div>
        <div
          className="microphone-visual-art"
          aria-hidden="true"
        />
        <div
          className="microphone-timeline"
          aria-hidden="true"
        />
      </div>
      <div className="microphone-controls">
        <p className="microphone-hint" aria-live="polite">
          {needsPermission
            ? permission === "denied" ? "Allow microphone access in your browser settings, then retry."
              : permission === "unavailable" ? "Microphone recording is unavailable on this device."
                : permission === "requesting" ? "Waiting for microphone permission…"
                  : "Enable your microphone to start speaking."
            : status === "idle" ? (permission === "remembered" ? "Press and hold to speak. Your browser may ask for access." : "Press and hold to speak.") : LABELS[status]}
        </p>
        {needsPermission ? (
          <button type="button" className="microphone-button microphone-enable"
            disabled={disabled || permission === "requesting"}
            onClick={onEnableMicrophone}>
            <Mic aria-hidden="true" />{permission === "requesting" ? "Enabling…" : (permission === "denied" || permission === "unavailable") ? "Retry microphone" : "Enable microphone"}
          </button>
        ) : <m.button
          type="button"
          layout
          initial={false}
          transition={reduceMotion ? { duration: 0 } : {
            layout: { type: "spring", stiffness: 520, damping: 38, mass: 0.72 },
            borderRadius: { type: "spring", stiffness: 460, damping: 34 },
          }}
          animate={{ borderRadius: isRecording ? "50%" : "999px" }}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerRelease}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={handlePointerCancel}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          onBlur={handleBlur}
          className="microphone-button"
          disabled={disabled || (status === "thinking" || status === "generating")}
          data-recording={isRecording}
          aria-label={LABELS[status]}
          aria-pressed={isRecording}
        >
          <m.span className="microphone-icon-shell" layout aria-hidden="true">
            <AnimatePresence>
              {isRecording && !reduceMotion && (
                <>
                  <m.span
                    key="wave-one"
                    className="microphone-wave"
                    initial={{ opacity: 0, scale: 0.55 }}
                    animate={{ opacity: [0, 0.22, 0], scale: [0.55, 1.15, 1.65] }}
                    exit={{ opacity: 0, scale: 0.55 }}
                    transition={{ duration: 1.7, ease: [0.2, 0.65, 0.3, 1], repeat: Infinity }}
                  />
                  <m.span
                    key="wave-two"
                    className="microphone-wave"
                    initial={{ opacity: 0, scale: 0.55 }}
                    animate={{ opacity: [0, 0.16, 0], scale: [0.55, 1.15, 1.65] }}
                    exit={{ opacity: 0, scale: 0.55 }}
                    transition={{ duration: 1.7, delay: 0.85, ease: [0.2, 0.65, 0.3, 1], repeat: Infinity }}
                  />
                </>
              )}
            </AnimatePresence>
            <m.span
              className="microphone-icon-core"
              animate={isRecording && !reduceMotion
                ? { scale: [1, 1.09, 0.98, 1.04, 1] }
                : { scale: 1 }}
              transition={isRecording && !reduceMotion
                ? { duration: 1.35, ease: "easeInOut", repeat: Infinity }
                : { type: "spring", stiffness: 500, damping: 30 }}
            >
              <Mic className="microphone-icon" />
            </m.span>
          </m.span>
          <AnimatePresence initial={false} mode="popLayout">
            {!isRecording && (
              <m.span
                key="microphone-label"
                className="microphone-button-label"
                initial={{ opacity: 0, x: 8, filter: "blur(3px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: -8, filter: "blur(3px)" }}
                transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {status === "idle"
                  ? "Hold to talk"
                  : (status === "thinking" || status === "generating")
                    ? "Thinking…"
                    : "Interrupt"}
              </m.span>
            )}
          </AnimatePresence>
        </m.button>}
      </div>
      </Panel>
    </LazyMotion>
  );
}
