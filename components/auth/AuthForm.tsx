"use client";

import { useEffect, useState } from "react";
import { notify } from "@/lib/notifications";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import Button from "@/components/ui/Button";
import Panel from "@/components/ui/Panel";
import { useAuth } from "@/components/auth/AuthProvider";
import { rememberSession } from "@/lib/supabase/browser";

type AuthMode = "sign-in" | "sign-up";

export default function AuthForm({ configurationError, initialMode = "sign-in", showGuestOption = true }: {
  configurationError: string;
  initialMode?: AuthMode;
  showGuestOption?: boolean;
}) {
  const { client } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (configurationError) notify.error(configurationError); }, [configurationError]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) return notify.error(configurationError || "Authentication is not available yet.");
    if (password.length < 8) return notify.error("Use a password with at least 8 characters.");

    rememberSession(remember);
    setBusy(true);
    try {
      if (mode === "sign-up") {
        const { data, error: authError } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/` },
        });
        if (authError) throw authError;
        if (!data.session) notify.success("Check your email to confirm your account, then sign in.");
      } else {
        const { error: authError } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
      }
    } catch (cause) {
      notify.error(cause instanceof Error ? cause.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    if (!client) return notify.error(configurationError || "Authentication is not available yet.");
    rememberSession(remember);
    setBusy(true);
    try {
      const { error: authError } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/` },
      });
      if (authError) throw authError;
    } catch (cause) {
      notify.error(cause instanceof Error ? cause.message : "Google sign in failed. Please try again.");
      setBusy(false);
    }
  }

  async function continueAsGuest() {
    if (!client) return notify.error(configurationError || "Authentication is not available yet.");
    rememberSession(true);
    setBusy(true);
    try {
      const { error: authError } = await client.auth.signInAnonymously();
      if (authError) throw authError;
    } catch (cause) {
      notify.error(cause instanceof Error ? cause.message : "Guest sign in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel className="auth-panel" aria-label="Sign in or continue as a guest">
      <div className="auth-heading">
        <span className="auth-eyebrow">YOUR VOICE, YOUR SPACE</span>
        <h2 className="auth-title">A little more personal.</h2>
        <p className="auth-copy">Sign in to save your convos, or continue privately as a guest.</p>
      </div>

      <div className="auth-mode-switch" data-mode={mode} role="tablist" aria-label="Account access">
        <Button role="tab" aria-selected={mode === "sign-in"} onClick={() => setMode("sign-in")}>Sign in</Button>
        <Button role="tab" aria-selected={mode === "sign-up"} onClick={() => setMode("sign-up")}>Create account</Button>
      </div>

      <form className="auth-form" onSubmit={submit}>
        <label className="auth-field">
          <span>Email</span>
          <input
            autoComplete="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            maxLength={254}
          />
        </label>
        <label className="auth-field">
          <span>Password</span>
          <span className="auth-password-wrap">
            <input
              autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              maxLength={128}
            />
            <Button
              className="auth-password-toggle"
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </span>
        </label>

        <label className="auth-remember">
          <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
          <span>Remember me on this device</span>
        </label>


        <Button variant="primary" className="auth-submit" type="submit" disabled={busy || !client}>
          <span key={mode} className="view-enter">{busy ? "Please wait…" : mode === "sign-up" ? "Create account" : "Sign in"}</span>
        </Button>
      </form>

      <div className="auth-divider"><span>OR</span></div>
      <div className="auth-alternatives">
        <Button variant="secondary" className="auth-secondary" onClick={signInWithGoogle} disabled={busy || !client}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18">
            <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.91c1.7-1.56 2.69-3.86 2.69-6.61Z" />
            <path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.95-2.19l-2.91-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
            <path fill="#FBBC05" d="M3.97 10.71a5.42 5.42 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3.01-2.33Z" />
            <path fill="#EA4335" d="M9 3.59c1.32 0 2.5.45 3.43 1.34l2.57-2.57A8.64 8.64 0 0 0 9 0 9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.17 6.66 3.59 9 3.59Z" />
          </svg>
          Continue with Google
        </Button>
        {showGuestOption && <Button variant="text" className="auth-guest" onClick={continueAsGuest} disabled={busy || !client}>
          Continue as Guest <ArrowRight className="auth-guest-arrow" aria-hidden="true" />
        </Button>}
      </div>
    </Panel>
  );
}
