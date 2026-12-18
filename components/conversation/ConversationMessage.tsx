import ReplayButton from "@/components/ui/ReplayButton";
import ConfirmDeleteButton from "@/components/ui/ConfirmDeleteButton";
import type { ConversationDisplayMessage } from "@/types/conversation";

export default function ConversationMessage({
  message,
  onReplay,
  onDelete,
  canDelete,
}: {
  message: ConversationDisplayMessage;
  onReplay: (audioSrc: string) => void;
  onDelete: (recordingId: string) => void;
  canDelete: boolean;
}) {
  const { audioSrc, recordingId } = message;
  return (
    <div className="conversation-message" data-role={message.role}>
      <span className="conversation-message-label">{message.role === "user" ? "You" : "Qwerty"}</span>
      <p className="conversation-message-copy">{message.content}</p>
      {message.role === "assistant" && (audioSrc || recordingId) && (
        <div className="message-actions">
          {audioSrc && <ReplayButton onClick={() => onReplay(audioSrc)} />}
          {recordingId && (
            <ConfirmDeleteButton
              label="Delete this recording and reply"
              title="Delete recording?"
              description="This permanently deletes the recording and its reply from this conversation."
              disabled={!canDelete}
              onConfirm={() => onDelete(recordingId)}
            />
          )}
        </div>
      )}
    </div>
  );
}
