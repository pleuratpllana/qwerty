"use client";

import type { Session } from "@supabase/supabase-js";
import ConversationPanel from "@/components/conversation/ConversationPanel";
import MicrophonePanel from "@/components/microphone/MicrophonePanel";
import RecordingQuotaCard from "@/components/quota/RecordingQuotaCard";
import { useVoiceConversation } from "@/hooks/useVoiceConversation";

export default function VoiceConversation({ session }: { session: Session }) {
  const voice = useVoiceConversation(session);
  const busy = voice.status !== "idle" || voice.isLoadingConversation;

  return (
    <>
      <div className="conversation-layout">
        <MicrophonePanel
          status={voice.status}
          disabled={!voice.quota || voice.quotaError || voice.quota.remaining <= 0 || voice.isLoadingConversation}
          onPressStart={voice.startListening}
          onPressEnd={voice.stopListening}
          onPressCancel={voice.cancelListening}
          permission={voice.microphonePermission}
          onEnableMicrophone={voice.enableMicrophone}
        />
        <ConversationPanel
          messages={voice.messages}
          conversations={voice.conversations}
          activeConversationId={voice.activeConversationId}
          isGuest={voice.isGuest}
          busy={busy}
          loading={voice.isLoadingConversation}
          onReplay={voice.replaySpeech}
          onSelect={voice.selectConversation}
          onNew={voice.startNewConversation}
          onDeleteConversation={voice.deleteConversation}
          onDeleteRecording={voice.deleteRecording}
        />
      </div>
      <RecordingQuotaCard
        quota={voice.quota}
        isGuest={voice.isGuest}
        loading={voice.quotaLoading}
        error={voice.quotaError}
        onRetry={() => { void voice.refreshQuota().catch(() => {}); }}
      />
    </>
  );
}
