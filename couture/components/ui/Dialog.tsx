"use client";
import { useEffect, useRef } from "react";

/** Native modal dialog: the browser provides the focus trap, Escape key and inert background. */
export function Dialog({ open, onClose, label, className, children }: { open: boolean; onClose: () => void; label: string; className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      document.documentElement.style.overflow = "hidden";
    }
    if (!open && d.open) d.close();
    if (!open) return;
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} aria-label={label} className={className} onClose={onClose} onCancel={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {children}
    </dialog>
  );
}
