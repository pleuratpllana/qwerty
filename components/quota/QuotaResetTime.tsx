"use client";

import { useSyncExternalStore } from "react";

function nextReset() {
  const date = new Date();
  date.setUTCHours(24, 0, 0, 0);
  return date;
}

function subscribe(onChange: () => void) {
  let timeout: number;
  const schedule = () => {
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => {
      onChange();
      schedule();
    }, nextReset().getTime() - Date.now() + 1000);
  };
  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      onChange();
      schedule();
    }
  };
  schedule();
  document.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    window.clearTimeout(timeout);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

function getLocalResetTime() {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(nextReset());
}

function getServerResetTime() {
  return null;
}

export default function QuotaResetTime() {
  const localTime = useSyncExternalStore(subscribe, getLocalResetTime, getServerResetTime);
  return localTime
    ? <>Next reset · {localTime} (your local time)</>
    : <>Allowances reset at midnight UTC.</>;
}
