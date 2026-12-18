"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import AuthForm from "@/components/auth/AuthForm";
import Button from "@/components/ui/Button";

export default function GuestRegistrationDialog({ configurationError, onClose }: {
  configurationError: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} className="confirm-modal registration-dialog" aria-label="Account access"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <Button className="registration-close" aria-label="Close account access" onClick={onClose}>
        <X aria-hidden="true" />
      </Button>
      <AuthForm configurationError={configurationError} initialMode="sign-up" showGuestOption={false} />
    </dialog>
  );
}
