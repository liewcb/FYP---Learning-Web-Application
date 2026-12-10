"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

interface ReportReviewDialogProps {
  readonly closeHref: string;
  readonly labelledBy: string;
  readonly children: ReactNode;
}

export function ReportReviewDialog({ closeHref, labelledBy, children }: ReportReviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      dialogRef.current?.close();
    }
  }

  return (
    <dialog
      className="buddy-dialog report-review-dialog"
      ref={dialogRef}
      aria-labelledby={labelledBy}
      onClose={() => router.replace(closeHref, { scroll: false })}
      onClick={closeOnBackdrop}
    >
      <div className="report-review-window">
        <button
          className="buddy-dialog-close"
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close report"
        >
          ×
        </button>
        {children}
      </div>
    </dialog>
  );
}
