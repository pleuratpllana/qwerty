"use client";

import { useState } from "react";
import GuestRegistrationDialog from "@/components/auth/GuestRegistrationDialog";
import AuthForm from "@/components/auth/AuthForm";
import { useAuth } from "@/components/auth/AuthProvider";
import Header from "@/components/layout/Header";
import VoiceConversation from "@/components/voice/VoiceConversation";

export default function QwertyApp() {
  const { session, isLoading, configurationError } = useAuth();
  const [registrationGuestId, setRegistrationGuestId] = useState<string | null>(null);

  return (
    <div className="app-shell">
      <Header onRegister={() => setRegistrationGuestId(session?.user.id ?? null)} />
      <main className="page-main">
        <div className="page-intro">
          <h1 className="page-title">Learn in my own voice</h1>
          <p className="page-subtitle">
            My coding assistant, powered by my voice. Start by asking a question.
          </p>
        </div>
        {isLoading ? (
          <div className="auth-loading" role="status">Restoring your session…</div>
        ) : session ? (
          <VoiceConversation key={session.user.id} session={session} />
        ) : (
          <AuthForm configurationError={configurationError} />
        )}
      </main>
      {session?.user.is_anonymous && registrationGuestId === session.user.id && (
        <GuestRegistrationDialog configurationError={configurationError} onClose={() => setRegistrationGuestId(null)} />
      )}
    </div>
  );
}
