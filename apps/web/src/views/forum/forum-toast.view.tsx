"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface ForumToastProps {
  readonly message: string;
  readonly link?: { readonly href: string; readonly label: string };
}

const visibleMs = 6000;

/**
 * A short confirmation that floats at the bottom of the screen and hides
 * itself after a few seconds. Give it a new `key` for each event so a second
 * post shows a fresh toast.
 */
export function ForumToast({ message, link }: ForumToastProps) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setOpen(false), visibleMs);
    return () => window.clearTimeout(timer);
  }, []);

  if (!open) {
    return null;
  }

  return (
    <div className="forum-toast" role="status" aria-live="polite">
      <span className="forum-toast-icon" aria-hidden="true">✓</span>
      <span>{message}</span>
      {link ? (
        <Link href={link.href} onClick={() => setOpen(false)}>
          {link.label}
        </Link>
      ) : null}
      <button type="button" onClick={() => setOpen(false)} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
