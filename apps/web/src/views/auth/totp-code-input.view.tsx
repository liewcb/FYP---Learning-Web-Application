"use client";

import { useState } from "react";

import { normaliseTotpCode, totpCodeLength } from "@/models/auth/two-step.model";

interface TotpCodeInputProps {
  readonly id: string;
  readonly label: string;
  readonly error?: string;
  readonly hint?: string;
  /** Read-only while the form is being sent. */
  readonly busy?: boolean;
}

/**
 * One box for the 6-digit code. Keeps digits only (so a pasted "123 456"
 * works) and sends the form as soon as the sixth digit is in. No `pattern`:
 * the browser would block that send while the pasted spaces are still in the
 * box. The forms skip browser validation; the server checks the code.
 */
export function TotpCodeInput({ id, label, error, hint, busy = false }: TotpCodeInputProps) {
  const [value, setValue] = useState("");
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="form-field two-step-code">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="000000"
        autoFocus
        required
        readOnly={busy}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          const digits = normaliseTotpCode(event.target.value).slice(0, totpCodeLength);

          setValue(digits);

          if (digits.length === totpCodeLength && !busy) {
            event.target.form?.requestSubmit();
          }
        }}
      />
      {error ? (
        <p className="field-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
