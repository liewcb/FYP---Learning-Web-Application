"use client";

import { startTransition, useActionState, useState } from "react";

import type {
  TwoStepSetupMode,
  TwoStepSetupState,
} from "@/models/auth/two-step.model";
import { TotpCodeInput } from "@/views/auth/totp-code-input.view";

export type TwoStepStartAction = () => Promise<TwoStepSetupState>;
export type TwoStepConfirmAction = (
  state: TwoStepSetupState,
  formData: FormData,
) => Promise<TwoStepSetupState>;

interface TwoStepSetupProps {
  readonly mode: TwoStepSetupMode;
  readonly next?: string;
  readonly startAction: TwoStepStartAction;
  readonly confirmAction: TwoStepConfirmAction;
  /** Shown as a Cancel button when moving to a new phone. */
  readonly onCancel?: () => void;
}

function groupSecret(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(" ") ?? secret;
}

function SecretKey({ secret }: { readonly secret: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="two-step-secret">
      <p className="field-hint">Can&apos;t scan it? Enter this key in the app instead:</p>
      <div className="two-step-secret-row">
        <code>{groupSecret(secret)}</code>
        <button
          className="button button-outline"
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(secret).then(
              () => setCopied(true),
              () => setCopied(false),
            );
          }}
        >
          {copied ? "Copied" : "Copy key"}
        </button>
      </div>
    </div>
  );
}

/** Scan a QR code with an authenticator app, then enter its first code. */
export function TwoStepSetup({ mode, next, startAction, confirmAction, onCancel }: TwoStepSetupProps) {
  // Called without arguments, so the last QR code is not sent back.
  const [started, start, starting] = useActionState<TwoStepSetupState>(
    () => startAction(),
    {},
  );
  const [confirmed, confirm, confirming] = useActionState(confirmAction, {});
  const [handled, setHandled] = useState(confirmed);
  const [attempt, setAttempt] = useState(0);
  const [answeredFactor, setAnsweredFactor] = useState<string | null>(null);
  const enrollment = started.enrollment;

  // A wrong code empties the box for the next try.
  if (confirmed !== handled) {
    setHandled(confirmed);
    setAttempt((current) => current + 1);
    setAnsweredFactor(enrollment?.factorId ?? null);
  }

  // An error about an earlier QR code is not shown under a new one.
  const confirmError =
    enrollment && answeredFactor === enrollment.factorId ? confirmed.error : undefined;

  if (confirmed.notice) {
    return (
      <p className="form-notice" role="status">
        {confirmed.notice}
      </p>
    );
  }

  const showCode = () => startTransition(() => start());

  if (!enrollment) {
    return (
      <div className="two-step-setup">
        <ol className="two-step-steps">
          <li>
            Install an authenticator app on your phone, such as Google Authenticator,
            Microsoft Authenticator or Authy.
          </li>
          <li>Scan the QR code shown on the next screen.</li>
          <li>Enter the 6-digit code the app shows.</li>
        </ol>
        {started.error ? (
          <p className="form-alert" role="alert">
            {started.error}
          </p>
        ) : null}
        <div className="two-step-actions">
          <button className="button button-dark" type="button" onClick={showCode} disabled={starting}>
            {starting ? "Preparing..." : "I have the app, show the QR code"}
          </button>
          {onCancel ? (
            <button className="button button-outline" type="button" onClick={onCancel}>
              Cancel
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="two-step-setup">
      <div className="two-step-qr">
        {/* A data: URL from Supabase Auth, so next/image cannot optimise it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={enrollment.qrCode}
          alt="QR code to scan with your authenticator app"
          width={184}
          height={184}
        />
        <p className="field-hint">
          In the app, add an account and scan this code. It appears as <strong>Athenix</strong>.
        </p>
      </div>

      <SecretKey secret={enrollment.secret} />

      <form className="auth-form" action={confirm} noValidate>
        <input type="hidden" name="factorId" value={enrollment.factorId} />
        <input type="hidden" name="mode" value={mode} />
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <TotpCodeInput
          key={`${enrollment.factorId}-${attempt}`}
          id="setup-code"
          label="Code from the app"
          error={confirmError}
          busy={confirming}
        />
        <div className="two-step-actions">
          <button className="button button-dark" type="submit" disabled={confirming}>
            {confirming
              ? "Checking..."
              : mode === "replace"
                ? "Switch to this phone"
                : "Turn on two-step verification"}
          </button>
          <button
            className="button button-outline"
            type="button"
            onClick={showCode}
            disabled={starting || confirming}
          >
            {starting ? "Preparing..." : "Show a new QR code"}
          </button>
          {onCancel ? (
            <button className="button button-outline" type="button" onClick={onCancel} disabled={confirming}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
