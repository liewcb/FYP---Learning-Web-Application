import type {
  TotpEnrollOutcome,
  TotpFactor,
  TotpVerifyOutcome,
} from "@/models/auth/two-step.model";

/** The signed-in user's authenticator apps (Supabase Auth TOTP factors). */
export interface TwoStepService {
  /** Asks Supabase Auth, so the list is current. */
  listFactors(): Promise<TotpFactor[]>;
  /** Starts linking an app; it works only after verify() with its first code. */
  enroll(friendlyName: string): Promise<TotpEnrollOutcome>;
  /** Checks a code; on success the session is upgraded to "aal2". */
  verify(factorId: string, code: string): Promise<TotpVerifyOutcome>;
  /** Removing a verified app needs an "aal2" session. */
  remove(factorId: string): Promise<boolean>;
}
