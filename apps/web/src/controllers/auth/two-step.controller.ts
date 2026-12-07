import type { AuthActionResult } from "@/controllers/auth/auth.controller";
import { loadCurrentAccount, type CurrentAccount } from "@/controllers/shared/current-viewer";
import type { ProfileRepository } from "@/interfaces/repositories/profile.repository";
import type { AuthService } from "@/interfaces/services/auth-service.interface";
import type { LoginAttemptStore } from "@/interfaces/services/login-attempt-store.interface";
import type { TwoStepService } from "@/interfaces/services/two-step-service.interface";
import { authRoutes } from "@/models/auth/auth-routes";
import {
  normaliseTotpCode,
  requiresTwoStep,
  totpFailureMessage,
  twoStepAttemptKey,
  twoStepAttemptPolicy,
  twoStepDestination,
  twoStepMessages,
  validateTotpCode,
  type TwoStepCodeState,
  type TwoStepPage,
  type TwoStepSetupMode,
  type TwoStepSetupState,
  type TwoStepStatus,
} from "@/models/auth/two-step.model";

export class TwoStepController {
  constructor(
    private readonly auth: AuthService,
    private readonly profiles: ProfileRepository,
    private readonly twoStep: TwoStepService,
    private readonly attempts: LoginAttemptStore,
  ) {}

  /** Decides what /two-step shows: the code, first-time setup, or nothing. */
  async page(next: unknown): Promise<TwoStepPage> {
    const current = await loadCurrentAccount(this.auth, this.profiles);

    if (!current) {
      return { mode: "redirect", to: authRoutes.signIn };
    }

    const destination = twoStepDestination(current.viewer.role, next);

    if (current.user.assuranceLevel === "aal2") {
      return { mode: "redirect", to: destination };
    }

    const factors = await this.twoStep.listFactors();

    if (factors.some((factor) => factor.verified)) {
      return { mode: "verify", viewer: current.viewer, next: destination };
    }

    if (requiresTwoStep(current.viewer.role)) {
      return { mode: "setup", viewer: current.viewer, next: destination };
    }

    return { mode: "redirect", to: destination };
  }

  /** The 6-digit code after the password. */
  async verify(input: {
    readonly code: string;
    readonly next: unknown;
  }): Promise<AuthActionResult<TwoStepCodeState>> {
    const current = await loadCurrentAccount(this.auth, this.profiles);

    if (!current) {
      return { status: "redirect", to: authRoutes.signIn };
    }

    const destination = twoStepDestination(current.viewer.role, input.next);

    if (current.user.assuranceLevel === "aal2") {
      return { status: "redirect", to: destination };
    }

    const code = normaliseTotpCode(input.code);
    const invalid = validateTotpCode(code);

    if (invalid) {
      return { status: "show", state: { error: invalid } };
    }

    const key = twoStepAttemptKey(current.user.id);
    let lockedUntil: Date | null;

    // Fails closed, like the password step.
    try {
      lockedUntil = await this.attempts.getLockedUntil(key);
    } catch (error) {
      console.error("Two-step lock check failed", error);

      return { status: "show", state: { error: twoStepMessages.unavailable } };
    }

    if (lockedUntil) {
      return {
        status: "show",
        state: { error: twoStepMessages.locked(lockedUntil, new Date()), locked: true },
      };
    }

    const factors = (await this.twoStep.listFactors()).filter((factor) => factor.verified);

    if (factors.length === 0) {
      return { status: "redirect", to: authRoutes.twoStep };
    }

    // Normally one app; while a new phone is being linked there can be two.
    for (const factor of factors) {
      const outcome = await this.twoStep.verify(factor.id, code);

      if (outcome.status === "verified") {
        try {
          await this.attempts.clear(key);
        } catch (error) {
          console.error("Unable to clear two-step attempts", error);
        }

        return { status: "redirect", to: destination };
      }

      if (outcome.reason !== "wrong_code") {
        return { status: "show", state: { error: totpFailureMessage(outcome.reason) } };
      }
    }

    try {
      const result = await this.attempts.recordFailure(key, twoStepAttemptPolicy);

      return {
        status: "show",
        state: result.lockedUntil
          ? { error: twoStepMessages.locked(result.lockedUntil, new Date()), locked: true }
          : { error: twoStepMessages.wrongCode(result.attemptsLeft) },
      };
    } catch (error) {
      console.error("Unable to record a wrong two-step code", error);

      return { status: "show", state: { error: twoStepMessages.unavailable } };
    }
  }

  /** Shows a QR code for a new authenticator app. */
  async startSetup(): Promise<TwoStepSetupState> {
    const current = await this.setupAccount();

    if ("error" in current) {
      return current;
    }

    const factors = await this.twoStep.listFactors();

    // With only the password, an attacker could otherwise link their own phone.
    if (current.user.assuranceLevel !== "aal2" && factors.some((factor) => factor.verified)) {
      return { error: twoStepMessages.verifyFirst };
    }

    // QR codes shown before but never confirmed.
    for (const factor of factors.filter((item) => !item.verified)) {
      await this.twoStep.remove(factor.id);
    }

    const outcome = await this.twoStep.enroll(`Authenticator app ${new Date().toISOString()}`);

    return outcome.status === "enrolled"
      ? { enrollment: outcome.enrollment }
      : { error: totpFailureMessage(outcome.reason) };
  }

  /** The first code from the new app turns it on; any older app stops working. */
  async confirmSetup(input: {
    readonly factorId: string;
    readonly code: string;
    readonly mode: TwoStepSetupMode;
    readonly next: unknown;
  }): Promise<AuthActionResult<TwoStepSetupState>> {
    const current = await this.setupAccount();

    if ("error" in current) {
      return { status: "show", state: current };
    }

    const code = normaliseTotpCode(input.code);
    const invalid = validateTotpCode(code);

    if (invalid) {
      return { status: "show", state: { error: invalid } };
    }

    const factors = await this.twoStep.listFactors();
    const pending = factors.find((factor) => factor.id === input.factorId && !factor.verified);

    if (!pending) {
      return { status: "show", state: { error: twoStepMessages.setupExpired } };
    }

    if (current.user.assuranceLevel !== "aal2" && factors.some((factor) => factor.verified)) {
      return { status: "show", state: { error: twoStepMessages.verifyFirst } };
    }

    const outcome = await this.twoStep.verify(pending.id, code);

    if (outcome.status === "failed") {
      return { status: "show", state: { error: totpFailureMessage(outcome.reason) } };
    }

    // The session is "aal2" now, which removing a verified app requires.
    for (const factor of factors.filter((item) => item.verified)) {
      await this.twoStep.remove(factor.id);
    }

    return input.mode === "replace"
      ? { status: "show", state: { notice: twoStepMessages.replaced } }
      : { status: "redirect", to: twoStepDestination(current.viewer.role, input.next) };
  }

  /** For the admin profile page. */
  async status(): Promise<TwoStepStatus> {
    const verified = (await this.twoStep.listFactors()).filter((factor) => factor.verified);

    return { enabled: verified.length > 0, since: verified[0]?.createdAt ?? null };
  }

  private async setupAccount(): Promise<CurrentAccount | { readonly error: string }> {
    const current = await loadCurrentAccount(this.auth, this.profiles);

    if (!current) {
      return { error: twoStepMessages.signedOut };
    }

    if (!requiresTwoStep(current.viewer.role)) {
      return { error: twoStepMessages.adminsOnly };
    }

    return current;
  }
}
