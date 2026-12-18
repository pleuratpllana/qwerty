"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import Button from "@/components/ui/Button";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return [parts[0], parts.length > 1 ? parts[parts.length - 1] : ""]
    .filter(Boolean).map((part) => Array.from(part)[0]).join("").toLocaleUpperCase();
}

function ProfileAvatar({ name, imageUrl }: { name: string; imageUrl: string }) {
  const [failedUrl, setFailedUrl] = useState("");
  return (
    <span className="profile-avatar" aria-hidden="true">
      {imageUrl && imageUrl !== failedUrl ? (
        <Image src={imageUrl} alt="" width={36} height={36} unoptimized onError={() => setFailedUrl(imageUrl)} />
      ) : name ? initials(name) : <UserRound />}
    </span>
  );
}

export default function ProfileDropdown({ name, role, imageUrl, isGuest, busy, onSignOut }: {
  name: string;
  role: string;
  imageUrl: string;
  isGuest: boolean;
  busy: boolean;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const displayName = name || (isGuest ? "Guest" : "Account");
  const subtitle = role || (isGuest ? "Guest session" : "");

  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="account-control" ref={container}>
      <Button ref={trigger} className="profile-trigger" aria-label={`Profile: ${displayName}`}
        aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(!open)}>
        <ProfileAvatar name={name} imageUrl={imageUrl} />
        <span className="profile-trigger-copy"><strong>{displayName}</strong>{subtitle && <span>{subtitle}</span>}</span>
        <ChevronDown className="profile-chevron" aria-hidden="true" />
      </Button>
        <div id={panelId} className="profile-dropdown motion-popover" data-open={open} inert={!open}>
          <div className="profile-summary">
            <ProfileAvatar name={name} imageUrl={imageUrl} />
            <span className="profile-summary-copy"><strong>{displayName}</strong>{subtitle && <span>{subtitle}</span>}</span>
          </div>
          <Button className="profile-signout" disabled={busy} onClick={onSignOut}>
            <LogOut aria-hidden="true" />{busy ? "Signing out…" : "Sign out"}
          </Button>
        </div>
    </div>
  );
}
