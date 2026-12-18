"use client";

import { useMemo, useState } from "react";
import { MessageSquareText, Search } from "lucide-react";
import Button from "@/components/ui/Button";
import StatusPill from "@/components/ui/StatusPill";
import type { ConversationSummary } from "@/types/conversation";

function formatActivity(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Activity unavailable";
  return new Intl.DateTimeFormat(undefined, {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  }).format(date);
}

export default function ConversationArchive({ conversations, activeId, disabled, onSelect }: {
  conversations: ConversationSummary[];
  activeId: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return conversations.filter((conversation) => conversation.title.toLocaleLowerCase().includes(term));
  }, [conversations, query]);

  return (
    <div className="conversation-archive">
      <label className="conversation-archive-search">
        <Search aria-hidden="true" />
        <input value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Search saved conversations" aria-label="Search saved conversations" />
      </label>
      <div className="conversation-archive-list">
        {filtered.map((conversation) => (
          <Button key={conversation.id} className="conversation-archive-item" disabled={disabled}
            aria-current={conversation.id === activeId ? "true" : undefined} onClick={() => onSelect(conversation.id)}>
            <MessageSquareText className="conversation-archive-icon" aria-hidden="true" />
            <span className="conversation-archive-details">
              <strong>{conversation.title}</strong>
              <time dateTime={conversation.updated_at}>Last activity · {formatActivity(conversation.updated_at)}</time>
            </span>
            {conversation.id === activeId && <StatusPill>Current</StatusPill>}
          </Button>
        ))}
        {!filtered.length && <p className="conversation-archive-empty" role="status">
          {query.trim() ? "No matching conversations." : "No saved conversations yet."}
        </p>}
      </div>
    </div>
  );
}
