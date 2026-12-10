import { adminBasePath } from "@/models/admin/admin.model";
import { authRoutes, safeRedirectPath } from "@/models/auth/auth-routes";
import { minutesUntil, type AttemptPolicy } from "@/models/auth/login-attempts.model";
import type { UserRole, Viewer } from "@/models/profile/profile.model";

export type AssuranceLevel = "aal1" | "aal2";

export function toAssuranceLevel(value: unknown): AssuranceLevel | null {
  return value === "aal1" || value === "aal2" ? value : null;
}

export function requiresTwoStep(role: UserRole): boolean {
  return role === "admin";
}

export const twoStepIssuer = "Athenix";

export interface TotpFactor {
  readonly id: string;
  readonly verified: boolean;
  readonly createdAt: string;
}

export interface TotpEnrollment {
  readonly factorId: string;
  readonly qrCode: string;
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

export type TwoStepPage =
  | { readonly mode: "verify"; readonly viewer: Viewer; readonly next: string }
  | { readonly mode: "setup"; readonly viewer: Viewer; readonly next: string }
  | { readonly mode: "redirect"; readonly to: string };

export interface TwoStepCodeState {
  readonly error?: string;
  readonly locked?: boolean;
}

export type TwoStepSetupMode = "required" | "replace";

export interface TwoStepSetupState {
  readonly enrollment?: TotpEnrollment;
  readonly error?: string;
  readonly notice?: string;
}

export interface TwoStepStatus {
  readonly enabled: boolean;
  readonly since: string | null;
}
