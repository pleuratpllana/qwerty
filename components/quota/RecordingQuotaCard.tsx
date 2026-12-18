import Panel from "@/components/ui/Panel";
import StatusPill from "@/components/ui/StatusPill";
import Button from "@/components/ui/Button";
import QuotaResetTime from "@/components/quota/QuotaResetTime";
import type { RecordingQuota } from "@/types/conversation";

export default function RecordingQuotaCard({ quota, isGuest, loading, error, onRetry }: {
  quota: RecordingQuota | null;
  isGuest: boolean;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  return (
    <section className="quota-section" aria-label="Daily recording allowances">
      <div className="quota-cards">
        <Panel className="quota-card" data-current="true">
          <div className="quota-card-header">
            <strong>{isGuest ? "5 recordings / day" : "10 recordings / day"}</strong>
            <StatusPill>{isGuest ? "Guest allowance" : "Account allowance"}</StatusPill>
          </div>
          <span className="quota-card-copy">
            {quota
              ? `You have ${quota.remaining} ${quota.remaining === 1 ? "recording" : "recordings"} remaining today.`
              : error ? "Allowance unavailable." : "Checking allowance…"}
          </span>
          {error && (
            <div className="quota-retry">
              <span className="quota-card-copy" role="status">Could not refresh your allowance.</span>
              <Button variant="secondary" disabled={loading} onClick={onRetry}>
                {loading ? "Retrying…" : "Retry"}
              </Button>
            </div>
          )}
        </Panel>
      </div>
      <p className="quota-note">
        <span className="quota-reset-time"><QuotaResetTime /></span>{isGuest && " Guest conversations are temporary and are cleared when you sign out."}
      </p>
    </section>
  );
}
