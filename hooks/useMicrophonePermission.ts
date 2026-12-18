"use client";

import { useEffect, useState } from "react";
import { notify } from "@/lib/notifications";

export type MicrophonePermission = "prompt" | "requesting" | "granted" | "denied" | "unavailable";

export function microphoneErrorMessage(cause: unknown) {
  if (cause instanceof DOMException) {
    switch (cause.name) {
      case "NotAllowedError":
      case "SecurityError":
        return "Microphone access was denied. Enable it in your browser’s site settings, then try again.";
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

export function useMicrophonePermission() {
  const [permission, setPermission] = useState<MicrophonePermission>("prompt");

  useEffect(() => {
    let active = true;
    let result: PermissionStatus | undefined;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      void Promise.resolve().then(() => { if (active) setPermission("unavailable"); });
      return () => { active = false; };
    }
    if (navigator.permissions?.query) {
      void navigator.permissions.query({ name: "microphone" as PermissionName }).then((status) => {
        if (!active) return;
        result = status;
        const update = () => setPermission(status.state === "prompt" ? "prompt" : status.state);
        update();
        status.addEventListener("change", update);
        removeListener = () => status.removeEventListener("change", update);
      }).catch(() => {});
    }
    let removeListener = () => {};
    return () => { active = false; if (result) removeListener(); };
  }, []);

  async function getStream() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setPermission("unavailable");
      throw new Error("Microphone recording is not supported in this browser.");
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setPermission("granted");
      return stream;
    } catch (cause) {
      setPermission(cause instanceof DOMException && (cause.name === "NotAllowedError" || cause.name === "SecurityError")
        ? "denied" : "unavailable");
      throw cause;
    }
  }

  async function enableMicrophone() {
    setPermission("requesting");
    try {
      const stream = await getStream();
      stream.getTracks().forEach((track) => track.stop());
    } catch (cause) {
      notify.error(microphoneErrorMessage(cause));
    }
  }

  return { permission, getStream, enableMicrophone };
}
