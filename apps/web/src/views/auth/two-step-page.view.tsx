import type { TwoStepPage } from "@/models/auth/two-step.model";
import { AuthShell } from "@/views/auth/auth-shell.view";
import { TwoStepCodeForm, type TwoStepCodeAction } from "@/views/auth/two-step-code-form.view";
import {
  TwoStepSetup,
  type TwoStepConfirmAction,
  type TwoStepStartAction,
} from "@/views/auth/two-step-setup.view";

interface TwoStepPageViewProps {
  readonly page: Exclude<TwoStepPage, { readonly mode: "redirect" }>;
  readonly verifyAction: TwoStepCodeAction;
  readonly startSetupAction: TwoStepStartAction;
  readonly confirmSetupAction: TwoStepConfirmAction;
  readonly signOutAction: () => Promise<void>;
}

/** After the password: the 6-digit code, or linking an app the first time. */
export function TwoStepPageView({
  page,
  verifyAction,
  startSetupAction,
  confirmSetupAction,
  signOutAction,
}: TwoStepPageViewProps) {
  const setup = page.mode === "setup";

  return (
    <AuthShell
      title={setup ? "Set up two-step verification" : "Enter your code"}
      subtitle={
        setup
          ? "Administrator accounts need a code from your phone as well as the password. It takes about a minute."
          : "Open your authenticator app and enter the 6-digit code shown for Athenix."
      }
      back={
        <form action={signOutAction}>
          <button className="back-link" type="submit">
            <span aria-hidden="true">←</span> Log out and use another account
          </button>
        </form>
      }
      footer={
        setup ? (
          <>Signed in as {page.viewer.email}</>
        ) : (
          <>Lost your phone? Ask the project owner to reset two-step verification for your account.</>
        )
      }
    >
      {setup ? (
        <TwoStepSetup
          mode="required"
          next={page.next}
          startAction={startSetupAction}
          confirmAction={confirmSetupAction}
        />
      ) : (
        <TwoStepCodeForm action={verifyAction} next={page.next} />
      )}
    </AuthShell>
  );
}
