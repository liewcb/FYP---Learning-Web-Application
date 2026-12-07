import { adminBasePath } from "@/models/admin/admin.model";
import { authRoutes, safeRedirectPath } from "@/models/auth/auth-routes";
import { minutesUntil, type AttemptPolicy } from "@/models/auth/login-attempts.model";
import type { UserRole, Viewer } from "@/models/profile/profile.model";

/**
 * How strongly the session was signed in: "aal1" after the password only,
 * "aal2" after the 6-digit code as well.
 */
export type AssuranceLevel = "aal1" | "aal2";

export function toAssuranceLevel(value: unknown): AssuranceLevel | null {
  return value === "aal1" || value === "aal2" ? value : null;
}

/** Administrators must use an authenticator app; students do not. */
export function requiresTwoStep(role: UserRole): boolean {
  return role === "admin";
}

/** The name the authenticator app shows above the codes. */
export const twoStepIssuer = "Athenix";

/** An authenticator app linked to the account. */
export interface TotpFactor {
  readonly id: string;
  /** False until the first code from the app has been entered. */
  readonly verified: boolean;
  readonly createdAt: string;
}

/** What the setup screen shows while linking a new authenticator app. */
export interface TotpEnrollment {
  readonly factorId: string;
  /** An image (SVG data URL) of the QR code to scan. */
  readonly qrCode: string;
  /** The same key as text, for typing in when the QR code cannot be scanned. */
  readonly secret: string;
}

export type TotpFailureReason =
  | "wrong_code"
  | "expired"
  | "rate_limited"
  | "not_allowed"
  | "disabled"
  | "unavailable";

export type TotpEnrollOutcome =
  | { readonly status: "enrolled"; readonly enrollment: TotpEnrollment }
  | { readonly status: "failed"; readonly reason: TotpFailureReason };

export type TotpVerifyOutcome =
  | { readonly status: "verified" }
  | { readonly status: "failed"; readonly reason: TotpFailureReason };

export const totpCodeLength = 6;

/** Keeps the digits, so "123 456" and "123-456" work. */
export function normaliseTotpCode(value: string): string {
  return value.replace(/\D/g, "");
}

export function validateTotpCode(code: string): string | undefined {
  if (!code) {
    return "Enter the 6-digit code from your authenticator app.";
  }

  if (code.length !== totpCodeLength) {
    return "The code is 6 digits. Enter the one your app shows now.";
  }

  return undefined;
}

/** Five wrong codes in a row lock the code step for 15 minutes. */
export const twoStepAttemptPolicy: AttemptPolicy = {
  maxAttempts: 5,
  lockMinutes: 15,
};

export function twoStepAttemptKey(userId: string): string {
  return `two-step:${userId}`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export const twoStepMessages = {
  wrongCode: (attemptsLeft: number) =>
    `That code didn't work. Enter the code your app shows now. ${plural(attemptsLeft, "attempt")} left.`,
  locked: (until: Date, now: Date) =>
    `Too many wrong codes. Try again in ${plural(minutesUntil(until, now), "minute")}.`,
  wrongSetupCode:
    "That code didn't work. Check that you scanned this QR code, then enter the code the app shows now.",
  setupExpired: "This QR code is no longer valid. Show a new one and scan it again.",
  verifyFirst: "Enter the code from your current authenticator app first.",
  adminsOnly: "Two-step verification is set up for administrator accounts only.",
  signedOut: "Your session has ended. Log in again.",
  expired: "That took too long. Enter the code your app shows now.",
  rate_limited: "Too many attempts. Please wait a minute and try again.",
  disabled:
    "Authenticator apps are turned off for this project. Turn on TOTP under Authentication → Multi-Factor in Supabase.",
  unavailable: "Something went wrong. Please try again.",
  replaced: "Your new authenticator app is set up. Codes from the old one no longer work.",
} as const;

export function totpFailureMessage(reason: TotpFailureReason): string {
  switch (reason) {
    case "wrong_code":
      return twoStepMessages.wrongSetupCode;
    case "expired":
      return twoStepMessages.expired;
    case "not_allowed":
      return twoStepMessages.verifyFirst;
    case "rate_limited":
    case "disabled":
    case "unavailable":
      return twoStepMessages[reason];
  }
}

/** Where to go once the code step is done. */
export function twoStepDestination(role: UserRole, next: unknown): string {
  const fallback = role === "admin" ? adminBasePath : authRoutes.home;
  const destination = safeRedirectPath(next, fallback);

  return destination.startsWith(authRoutes.twoStep) ? fallback : destination;
}

export function twoStepHref(next?: string): string {
  return next && next !== authRoutes.home
    ? `${authRoutes.twoStep}?next=${encodeURIComponent(next)}`
    : authRoutes.twoStep;
}

/** What /two-step shows. */
export type TwoStepPage =
  | { readonly mode: "verify"; readonly viewer: Viewer; readonly next: string }
  | { readonly mode: "setup"; readonly viewer: Viewer; readonly next: string }
  | { readonly mode: "redirect"; readonly to: string };

export interface TwoStepCodeState {
  readonly error?: string;
  readonly locked?: boolean;
}

/** "required": first setup at login. "replace": moving to a new phone. */
export type TwoStepSetupMode = "required" | "replace";

export interface TwoStepSetupState {
  readonly enrollment?: TotpEnrollment;
  readonly error?: string;
  readonly notice?: string;
}

export interface TwoStepStatus {
  readonly enabled: boolean;
  /** When the authenticator app in use was linked. */
  readonly since: string | null;
}
