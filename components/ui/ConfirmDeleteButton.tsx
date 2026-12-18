"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import Button from "@/components/ui/Button";
import ConfirmModal from "@/components/ui/ConfirmModal";

export default function ConfirmDeleteButton({
  label,
  title,
  description,
  onConfirm,
  disabled = false,
}: {
  label: string;
  title: string;
  description: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  return (
    <>
    <Button
      className="quiet-icon-button"
      type="button"
      disabled={disabled}
      aria-label={label}
      title={label}
      onClick={() => { setHasOpened(true); setConfirming(true); }}
    >
      <Trash2 aria-hidden="true" />
    </Button>
    {hasOpened && <ConfirmModal open={confirming} title={title} description={description} confirmLabel="Delete"
      onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); onConfirm(); }} />}
    </>
  );
}
