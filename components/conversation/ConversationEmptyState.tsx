export default function ConversationEmptyState() {
  return (
    <div className="conversation-empty">
      <span className="conversation-empty-symbol" aria-hidden="true">
        “
      </span>
      <p>Hold to speak, then release to send.<br />Your question and reply will appear here.</p>
    </div>
  );
}
