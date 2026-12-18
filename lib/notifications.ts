"use client";

export type NotificationType = "error" | "success" | "info" | "warning";
export type Notification = { id: number; type: NotificationType; message: string };

const empty: Notification[] = [];
let notifications: Notification[] = empty;
let nextId = 0;
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const durations: Record<NotificationType, number> = { error: 8000, warning: 6500, success: 4000, info: 5000 };

function publish() {
  listeners.forEach((listener) => listener());
}

export function dismissNotification(id: number) {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
  notifications = notifications.filter((item) => item.id !== id);
  publish();
}

function show(type: NotificationType, message: string) {
  if (typeof window === "undefined" || !message.trim()) return;
  if (notifications.some((item) => item.type === type && item.message === message)) return;
  const id = ++nextId;
  if (notifications.length >= 5) dismissNotification(notifications[0].id);
  notifications = [...notifications, { id, type, message }];
  timers.set(id, setTimeout(() => dismissNotification(id), durations[type]));
  publish();
  return id;
}

export const notify = {
  error: (message: string) => show("error", message),
  success: (message: string) => show("success", message),
  info: (message: string) => show("info", message),
  warning: (message: string) => show("warning", message),
};

export const notificationStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  getSnapshot: () => notifications,
  getServerSnapshot: () => empty,
};
