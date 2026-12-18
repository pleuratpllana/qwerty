"use client";

import { useSyncExternalStore } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import Button from "@/components/ui/Button";
import { dismissNotification, notificationStore } from "@/lib/notifications";
import type { NotificationType } from "@/lib/notifications";

const icons = { error: AlertCircle, success: CheckCircle2, info: Info, warning: AlertTriangle };
const labels: Record<NotificationType, string> = { error: "Something went wrong", success: "Success", info: "Information", warning: "Please note" };

export default function NotificationViewport() {
  const items = useSyncExternalStore(notificationStore.subscribe, notificationStore.getSnapshot, notificationStore.getServerSnapshot);
  return (
    <section className="notification-viewport" aria-label="Notifications">
      {items.map(({ id, type, message }) => {
        const Icon = icons[type];
        return (
          <div key={id} className="notification-toast" data-type={type} role={type === "error" || type === "warning" ? "alert" : "status"}>
            <Icon className="notification-icon" aria-hidden="true" />
            <div className="notification-copy"><strong>{labels[type]}</strong><p>{message}</p></div>
            <Button className="notification-dismiss" aria-label="Dismiss notification" onClick={() => dismissNotification(id)}><X aria-hidden="true" /></Button>
          </div>
        );
      })}
    </section>
  );
}
