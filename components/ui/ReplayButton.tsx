import { RotateCcw } from "lucide-react";
import Button from "@/components/ui/Button";

export default function ReplayButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      className="replay-button"
      aria-label="Play this response again"
      title="Play again"
      onClick={onClick}
    >
      <RotateCcw className="replay-icon" aria-hidden="true" />
    </Button>
  );
}
