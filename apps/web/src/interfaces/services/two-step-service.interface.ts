import type {
  TotpEnrollOutcome,
  TotpFactor,
  TotpVerifyOutcome,
} from "@/models/auth/two-step.model";

export interface TwoStepService {
  listFactors(): Promise<TotpFactor[]>;
  enroll(friendlyName: string): Promise<TotpEnrollOutcome>;
  verify(factorId: string, code: string): Promise<TotpVerifyOutcome>;
  remove(factorId: string): Promise<boolean>;
}
