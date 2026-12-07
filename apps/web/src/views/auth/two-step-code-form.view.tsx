"use client";

import { useActionState, useState } from "react";

import type { TwoStepCodeState } from "@/models/auth/two-step.model";
import { TotpCodeInput } from "@/views/auth/totp-code-input.view";

export type TwoStepCodeAction = (
  state: TwoStepCodeState,
  formData: FormData,
) => Promise<TwoStepCodeState>;

interface TwoStepCodeFormProps {
  readonly action: TwoStepCodeAction;
  readonly next: string;
}

/** The 6-digit code after the password. */
export function TwoStepCodeForm({ action, next }: TwoStepCodeFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const [handled, setHandled] = useState(state);
  const [attempt, setAttempt] = useState(0);

  // A wrong code empties the box for the next try.
  if (state !== handled) {
    setHandled(state);
    setAttempt((current) => current + 1);
  }

  return (
    <form className="auth-form" action={formAction} noValidate>
      <input type="hidden" name="next" value={next} />
      <TotpCodeInput
        key={attempt}
        id="code"
        label="6-digit code"
        error={state.error}
        hint="The code changes every 30 seconds. Enter the one shown now."
        busy={pending}
      />
      <button className="button button-dark" type="submit" disabled={pending}>
        {pending ? "Checking..." : "Verify"}
      </button>
    </form>
  );
}
