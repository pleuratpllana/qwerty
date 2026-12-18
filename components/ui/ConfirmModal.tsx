"use client";

import { useEffect, useId, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import Button from "@/components/ui/Button";

export default function ConfirmModal({ open, title, description, confirmLabel = "Confirm", onCancel, onConfirm }: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    if (!open || !element) return;
    element.showModal();
    cancel.current?.focus();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open]);

  return (
    <dialog ref={dialog} className="confirm-modal" aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); onCancel(); }}>
      <div className="confirm-modal-heading">
        <AlertTriangle aria-hidden="true" />
        <h2 id={titleId}>{title}</h2>
      </div>
      <p id={descriptionId}>{description}</p>
      <div className="confirm-modal-actions">
        <Button ref={cancel} variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}
