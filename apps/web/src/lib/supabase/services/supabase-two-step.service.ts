import type { AuthError, SupabaseClient } from "@supabase/supabase-js";

import type { TwoStepService } from "@/interfaces/services/two-step-service.interface";
import {
  twoStepIssuer,
  type TotpEnrollOutcome,
  type TotpFactor,
  type TotpFailureReason,
  type TotpVerifyOutcome,
} from "@/models/auth/two-step.model";

const reasonsByCode: Record<string, TotpFailureReason> = {
  mfa_verification_failed: "wrong_code",
  mfa_verification_rejected: "wrong_code",
  mfa_challenge_expired: "expired",
  mfa_factor_not_found: "expired",
  over_request_rate_limit: "rate_limited",
  insufficient_aal: "not_allowed",
  mfa_totp_enroll_not_enabled: "disabled",
  mfa_totp_verify_not_enabled: "disabled",
};

function toReason(error: AuthError, action: string): TotpFailureReason {
  const reason = (error.code && reasonsByCode[error.code]) || "unavailable";

  if (reason === "unavailable") {
    console.error(`Two-step ${action} failed`, error.code, error.message);
  }

  return reason;
}

const svgPrefix = "data:image/svg+xml;utf-8,";

/**
 * supabase-js gives the QR code as raw SVG behind a data: prefix. Encoding it
 * keeps characters such as "#" from cutting the image short.
 */
function toQrDataUrl(qrCode: string): string {
  const svg = qrCode.startsWith(svgPrefix) ? qrCode.slice(svgPrefix.length) : qrCode;

  return svg.startsWith("data:")
    ? svg
    : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export class SupabaseTwoStepService implements TwoStepService {
  constructor(private readonly supabase: SupabaseClient) {}

  async listFactors(): Promise<TotpFactor[]> {
    const { data, error } = await this.supabase.auth.mfa.listFactors();

    if (error) {
      throw new Error(`Unable to list authenticator apps: ${error.message}`);
    }

    return data.all
      .filter((factor) => factor.factor_type === "totp")
      .map((factor) => ({
        id: factor.id,
        verified: factor.status === "verified",
        createdAt: factor.created_at,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async enroll(friendlyName: string): Promise<TotpEnrollOutcome> {
    const { data, error } = await this.supabase.auth.mfa.enroll({
      factorType: "totp",
      issuer: twoStepIssuer,
      friendlyName,
    });

    if (error) {
      return { status: "failed", reason: toReason(error, "setup") };
    }

    return {
      status: "enrolled",
      enrollment: {
        factorId: data.id,
        qrCode: toQrDataUrl(data.totp.qr_code),
        secret: data.totp.secret,
      },
    };
  }

  async verify(factorId: string, code: string): Promise<TotpVerifyOutcome> {
    // The new "aal2" session is saved to the cookies by the client.
    const { error } = await this.supabase.auth.mfa.challengeAndVerify({ factorId, code });

    if (error) {
      return { status: "failed", reason: toReason(error, "verification") };
    }

    return { status: "verified" };
  }

  async remove(factorId: string): Promise<boolean> {
    const { error } = await this.supabase.auth.mfa.unenroll({ factorId });

    if (error) {
      console.error("Unable to remove authenticator app", error.code, error.message);

      return false;
    }

    return true;
  }
}
