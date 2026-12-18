"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { Archive, MessagesSquare, Plus } from "lucide-react";
import ConversationArchive from "@/components/conversation/ConversationArchive";
import ConversationEmptyState from "@/components/conversation/ConversationEmptyState";
import ConversationMessage from "@/components/conversation/ConversationMessage";
import ConfirmDeleteButton from "@/components/ui/ConfirmDeleteButton";
import Panel from "@/components/ui/Panel";
import Button from "@/components/ui/Button";
import StatusPill from "@/components/ui/StatusPill";
import type { ConversationDisplayMessage, ConversationSummary } from "@/types/conversation";

export default function ConversationPanel({
  messages,
  conversations,
  activeConversationId,
  isGuest,
  busy,
  loading,
  onReplay,
  onSelect,
  onNew,
  onDeleteConversation,
  onDeleteRecording,
}: {
  messages: ConversationDisplayMessage[];
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  isGuest: boolean;
  busy: boolean;
  loading: boolean;
  onReplay: (audioSrc: string) => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDeleteConversation: (id: string) => void;
  onDeleteRecording: (id: string) => void;
}) {
  const transcript = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const readingPosition = useRef(0);
  const previousConversation = useRef(activeConversationId);
  const wasArchive = useRef(false);
  const mainTab = useRef<HTMLButtonElement>(null);
  const archiveTab = useRef<HTMLButtonElement>(null);
  const tabsId = useId();
  const [view, setView] = useState<"main" | "archive">("main");
  // Return to the transcript when recording or loading begins.
  if (busy && view === "archive") setView("main");
  const showArchive = !isGuest && view === "archive";

  useLayoutEffect(() => {
    if (previousConversation.current !== activeConversationId) {
      previousConversation.current = activeConversationId;
      followLatest.current = true;
      readingPosition.current = 0;
    }
    const log = transcript.current;
    if (showArchive) {
      wasArchive.current = true;
      return;
    }
    if (log && followLatest.current) log.scrollTop = log.scrollHeight;
    else if (log && wasArchive.current) log.scrollTop = readingPosition.current;
    wasArchive.current = false;
  }, [messages, showArchive, activeConversationId]);

  function openConversation(id: string) {
    if (busy) return;
    setView("main");
    onSelect(id);
  }

  function newTopic() {
    if (busy) return;
    setView("main");
    onNew();
  }

  return (
    <Panel className="conversation-panel" aria-label="Conversation">
      <div className="conversation-header">
        <h2 className="panel-title"><MessagesSquare aria-hidden="true" />Conversation</h2>
        <StatusPill>
          {messages.length} {messages.length === 1 ? "message" : "messages"}
        </StatusPill>
      </div>
      {!isGuest && (
        <div className="conversation-tools">
          <div className="conversation-tabs" role="tablist" aria-label="Conversation views" onKeyDown={(event) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === "Home" ? "main" : event.key === "End" ? "archive" : view === "main" ? "archive" : "main";
            if (busy && next === "archive") return;
            setView(next);
            (next === "main" ? mainTab : archiveTab).current?.focus();
          }}>
            <Button ref={mainTab} role="tab" id={`${tabsId}-main`} aria-controls={`${tabsId}-panel`}
              aria-selected={!showArchive} tabIndex={showArchive ? -1 : 0} className="conversation-tab" onClick={() => setView("main")}>
              <MessagesSquare aria-hidden="true" /><span>Main Conversation</span>
            </Button>
            <Button ref={archiveTab} role="tab" id={`${tabsId}-archive`} aria-controls={`${tabsId}-panel`}
              aria-selected={showArchive} tabIndex={showArchive ? 0 : -1} className="conversation-tab" disabled={busy}
              onClick={() => setView("archive")}>
              <Archive aria-hidden="true" /><span>Archive</span>
            </Button>
          </div>
          <Button className="conversation-new-topic" onClick={newTopic} disabled={busy} aria-label="Start a new topic" title="New topic">
            <Plus aria-hidden="true" /><span>New topic</span>
          </Button>
          {activeConversationId && !showArchive && (
            <ConfirmDeleteButton
              label="Delete this conversation"
              title="Delete conversation?"
              description="This permanently deletes the conversation and its saved recordings."
              disabled={busy}
              onConfirm={() => onDeleteConversation(activeConversationId)}
            />
          )}
        </div>
      )}
      {showArchive ? (
        <div key="archive" id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-archive`} className="conversation-view view-enter">
          <ConversationArchive conversations={conversations} activeId={activeConversationId} disabled={busy} onSelect={openConversation} />
        </div>
      ) : (
        <div key="main" id={`${tabsId}-panel`} role={isGuest ? undefined : "tabpanel"} aria-labelledby={isGuest ? undefined : `${tabsId}-main`}
          className="conversation-view view-enter">
          <div className="conversation-log" ref={transcript} role="log" aria-live="polite" aria-relevant="additions"
            onScroll={(event) => {
              const log = event.currentTarget;
              readingPosition.current = log.scrollTop;
              followLatest.current = log.scrollHeight - log.scrollTop - log.clientHeight <= 48;
            }}>
            {loading ? <p className="conversation-count" role="status">Loading conversation…</p> : null}
            {!loading && messages.length === 0 && <ConversationEmptyState />}
            {messages.map((message, index) => (
              <ConversationMessage
                message={message}
                onReplay={onReplay}
                onDelete={onDeleteRecording}
                canDelete={!busy}
                key={message.recordingId ?? `${message.role}-${index}`}
              />
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}
