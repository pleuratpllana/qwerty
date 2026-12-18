"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import Button from "@/components/ui/Button";
import ProfileDropdown from "@/components/auth/ProfileDropdown";
import { notify } from "@/lib/notifications";

export default function AccountControl({ onRegister }: { onRegister: () => void }) {
  const { session, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const user = session?.user;
  if (!user) return null;

  const isGuest = user.is_anonymous === true;
  const metadata = user.user_metadata ?? {};
  const readText = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const name = readText(metadata.full_name) || readText(metadata.name) || readText(metadata.display_name);
  const role = readText(metadata.job_title) || readText(metadata.role);
  const rawImage = readText(metadata.avatar_url) || readText(metadata.picture);
  let imageUrl = "";
  try {
    const url = new URL(rawImage);
    if (url.protocol === "https:" || url.protocol === "http:") imageUrl = url.href;
  } catch { /* No profile image supplied. */ }
  async function handleSignOut() {
    setBusy(true);
    try {
      await signOut();
    } catch {
      notify.error("Could not sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (isGuest) {
    return (
      <>
        <Button variant="text" className="guest-register" onClick={onRegister}>Register</Button>
        <div className="account-control guest-account-control">Viewing as Guest</div>
      </>
    );
  }

  return (
    <ProfileDropdown name={name} role={role} imageUrl={imageUrl} isGuest={isGuest} busy={busy} onSignOut={handleSignOut} />
  );
}
