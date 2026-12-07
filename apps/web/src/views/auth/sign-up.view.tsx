"use client";

import Link from "next/link";
import {
  startTransition,
  useActionState,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import { authRoutes } from "@/models/auth/auth-routes";
import {
  availabilityMessages,
  hasAccountStepErrors,
  normaliseEmail,
  passwordRules,
  signUpAccountFields,
  validateEmail,
  validateSignUpAccount,
  type AvailabilityCheck,
  type EmailCheck,
  type SignUpAccountField,
  type SignUpEchoValues,
  type SignUpFieldErrors,
  type SignUpFormState,
  type UsernameCheck,
} from "@/models/auth/auth.model";
import {
  emptyStudyProfileFormValues,
  normaliseUsername,
  profileLimits,
  validateUsername,
} from "@/models/profile/study-profile.model";
import { AuthShell } from "@/views/auth/auth-shell.view";
import { FormField } from "@/views/auth/form-field.view";
import { StudyProfileFields } from "@/views/profile/study-profile-fields.view";

interface SignUpViewProps {
  readonly action: (
    state: SignUpFormState,
    formData: FormData,
  ) => Promise<SignUpFormState>;
  readonly checkUsername: (username: string) => Promise<UsernameCheck>;
  readonly checkEmail: (email: string) => Promise<EmailCheck>;
}

type Step = "account" | "study";

type AvailabilityStatus =
  | { readonly state: "idle" }
  | {
      readonly state: "checking";
      readonly value: string;
      readonly request: Promise<AvailabilityCheck>;
    }
  | {
      /** "unchecked": the check itself failed, so it does not block. */
      readonly state: "available" | "taken" | "unchecked";
      readonly value: string;
      readonly message: string;
    };

const idle: AvailabilityStatus = { state: "idle" };

/**
 * Asks the server whether a username or email is free, for the hint under
 * the field and before leaving the first step. A check that is in flight or
 * already answered for the same value is reused rather than sent again.
 */
function useAvailability(options: {
  readonly check: (value: string) => Promise<AvailabilityCheck>;
  readonly normalise: (value: string) => string;
  readonly validate: (value: string) => string | undefined;
  readonly uncheckedMessage: string;
}) {
  const [status, setStatus] = useState<AvailabilityStatus>(idle);

  /** Resolves to null for an empty field. */
  function run(raw: string): Promise<AvailabilityCheck | null> {
    const value = options.normalise(raw);

    if (!value) {
      setStatus(idle);
      return Promise.resolve(null);
    }

    if (status.state !== "idle" && status.value === value) {
      if (status.state === "checking") {
        return status.request;
      }

      if (status.state !== "unchecked") {
        return Promise.resolve({
          available: status.state === "available",
          message: status.message,
        });
      }
    }

    // A badly formed value needs no round trip.
    const invalid = options.validate(value);

    if (invalid) {
      setStatus({ state: "taken", value, message: invalid });
      return Promise.resolve({ available: false, message: invalid });
    }

    const request = options
      .check(value)
      .catch((): AvailabilityCheck => ({
        available: null,
        message: options.uncheckedMessage,
      }));

    setStatus({ state: "checking", value, request });
    void request.then((result) =>
      setStatus((current) =>
        current.state === "checking" && current.request === request
          ? {
              state:
                result.available === null
                  ? "unchecked"
                  : result.available
                    ? "available"
                    : "taken",
              value,
              message: result.message,
            }
          : current,
      ),
    );

    return request;
  }

  return { status, run, reset: () => setStatus(idle) };
}

const emptyValues: SignUpEchoValues = {
  fullName: "",
  username: "",
  email: "",
  ...emptyStudyProfileFormValues,
};

const usernameHint =
  "You'll use this to log in. 3–30 lowercase letters, numbers or _.";
const emailHint = "We'll send a confirmation link here.";

export function SignUpView({ action, checkUsername, checkEmail }: SignUpViewProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const [step, setStep] = useState<Step>("account");
  const [handledState, setHandledState] = useState(state);
  const username = useAvailability({
    check: checkUsername,
    normalise: normaliseUsername,
    validate: (value) => validateUsername(value, { required: true }),
    uncheckedMessage: availabilityMessages.usernameUnchecked,
  });
  const email = useAvailability({
    check: checkEmail,
    normalise: normaliseEmail,
    validate: validateEmail,
    uncheckedMessage: availabilityMessages.emailUnchecked,
  });
  const [verifying, setVerifying] = useState(false);
  const [errors, setErrors] = useState<SignUpFieldErrors>({});
  const accountStep = useRef<HTMLFieldSetElement>(null);

  // Show the server's field errors, and go back to the account step if one
  // of its fields has a problem.
  if (state !== handledState) {
    setHandledState(state);
    username.reset();
    email.reset();
    setErrors(state.fieldErrors ?? {});

    if (hasAccountStepErrors(state.fieldErrors)) {
      setStep("account");
    }
  }

  const values = state.values ?? emptyValues;

  // Editing a field hides its error until the next check.
  function clearError(field: SignUpAccountField) {
    setErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const next = { ...current };
      delete next[field];

      return next;
    });
  }

  /** The error, hint and hint colour under a field that is checked live. */
  function availabilityDisplay(
    field: "username" | "email",
    status: AvailabilityStatus,
    hint: string,
  ) {
    return {
      error: errors[field] ?? (status.state === "taken" ? status.message : undefined),
      hint:
        status.state === "checking"
          ? `Checking ${field}...`
          : status.state === "available" || status.state === "unchecked"
            ? status.message
            : hint,
      hintTone: status.state === "available" ? ("success" as const) : ("default" as const),
    };
  }

  const usernameDisplay = availabilityDisplay("username", username.status, usernameHint);
  const emailDisplay = availabilityDisplay("email", email.status, emailHint);

  async function goToStudyStep() {
    const form = accountStep.current?.form;

    if (!form || verifying) {
      return;
    }

    const data = new FormData(form);
    const text = (name: SignUpAccountField) => {
      const value = data.get(name);

      return typeof value === "string" ? value : "";
    };

    const accountErrors = validateSignUpAccount({
      fullName: text("fullName"),
      username: text("username"),
      email: text("email"),
      password: text("password"),
      confirmPassword: text("confirmPassword"),
    });

    for (const [field, availability] of [
      ["username", username],
      ["email", email],
    ] as const) {
      if (!accountErrors[field] && availability.status.state === "taken") {
        accountErrors[field] = availability.status.message;
      }
    }

    setErrors((current) => {
      const next: SignUpFieldErrors = { ...current };

      for (const field of signUpAccountFields) {
        delete next[field];
      }

      return { ...next, ...accountErrors };
    });

    const firstInvalid = signUpAccountFields.find((field) => accountErrors[field]);

    if (firstInvalid) {
      form.querySelector<HTMLInputElement>(`#${firstInvalid}`)?.focus();
      return;
    }

    // Both are checked against existing accounts before the second step,
    // so a used email or username is caught here, not after "Create account".
    setVerifying(true);
    const [usernameCheck, emailCheck] = await Promise.all([
      username.run(text("username")),
      email.run(text("email")),
    ]);
    setVerifying(false);

    // Edited while the check ran: the result is for the old value.
    const now = new FormData(form);

    if (now.get("username") !== data.get("username") || now.get("email") !== data.get("email")) {
      return;
    }

    const taken =
      usernameCheck?.available === false
        ? "username"
        : emailCheck?.available === false
          ? "email"
          : null;

    if (taken) {
      form.querySelector<HTMLInputElement>(`#${taken}`)?.focus();
      return;
    }

    setStep("study");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (
      step === "account" &&
      event.key === "Enter" &&
      event.target instanceof HTMLInputElement
    ) {
      event.preventDefault();
      void goToStudyStep();
    }
  }

  // Submitting through startTransition (rather than the form's `action`
  // prop) stops React from resetting the form, so passwords typed on the
  // first step survive a validation error on the second.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    startTransition(() => formAction(formData));
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join your classmates and start learning smarter."
      back={
        state.notice ? null : step === "study" ? (
          <button
            className="back-link"
            type="button"
            onClick={() => setStep("account")}
          >
            <span aria-hidden="true">←</span> Back to account details
          </button>
        ) : (
          <Link className="back-link" href={authRoutes.signIn}>
            <span aria-hidden="true">←</span> Back to log in
          </Link>
        )
      }
      footer={
        <>
          Already have an account? <Link href={authRoutes.signIn}>Log in</Link>
        </>
      }
    >
      {state.notice ? (
        <div className="form-notice" role="status">
          <p>{state.notice}</p>
          <Link className="button button-dark" href={authRoutes.signIn}>
            Go to log in
          </Link>
        </div>
      ) : (
        <form
          className="auth-form"
          onSubmit={handleSubmit}
          onKeyDown={handleKeyDown}
          noValidate
        >
          <ol className="step-indicator" aria-label="Sign-up progress">
            <li
              className={step === "account" ? "active" : "done"}
              aria-current={step === "account" ? "step" : undefined}
            >
              <span>1</span> Account
            </li>
            <li
              className={step === "study" ? "active" : undefined}
              aria-current={step === "study" ? "step" : undefined}
            >
              <span>2</span> Study profile
            </li>
          </ol>

          {state.error ? (
            <p className="form-alert" role="alert">
              {state.error}
            </p>
          ) : null}

          <fieldset
            className="form-step"
            ref={accountStep}
            hidden={step !== "account"}
          >
            <legend className="sr-only">Account details</legend>
            <FormField
              id="fullName"
              label="Full name"
              autoComplete="name"
              autoCapitalize="words"
              defaultValue={values.fullName}
              error={errors.fullName}
              onChange={() => clearError("fullName")}
              minLength={profileLimits.fullNameMin}
              maxLength={profileLimits.fullNameMax}
            />
            <FormField
              id="username"
              label="Username"
              autoComplete="username"
              autoCapitalize="none"
              defaultValue={values.username}
              {...usernameDisplay}
              pattern="[A-Za-z0-9_]{3,30}"
              maxLength={profileLimits.usernameMax}
              onBlur={(event) => void username.run(event.currentTarget.value)}
              onChange={() => {
                username.reset();
                clearError("username");
              }}
            />
            <FormField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              defaultValue={values.email}
              {...emailDisplay}
              onBlur={(event) => void email.run(event.currentTarget.value)}
              onChange={() => {
                email.reset();
                clearError("email");
              }}
            />
            <FormField
              id="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              error={errors.password}
              onChange={() => clearError("password")}
              minLength={passwordRules.minLength}
              maxLength={passwordRules.maxLength}
              hint={`At least ${passwordRules.minLength} characters, with a letter and a number.`}
            />
            <FormField
              id="confirmPassword"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword}
              onChange={() => clearError("confirmPassword")}
            />

            <button
              className="button button-dark"
              type="button"
              onClick={() => void goToStudyStep()}
              disabled={verifying}
            >
              {verifying ? "Checking..." : "Continue"}
            </button>
          </fieldset>

          <fieldset className="form-step" hidden={step !== "study"}>
            <legend className="sr-only">Study profile</legend>
            <p className="step-intro">
              Help us match you with study partners. Everything here is
              optional and you can change it later in your profile.
            </p>

            <StudyProfileFields values={values} errors={errors} />

            <div className="step-actions">
              <button
                className="button button-outline"
                type="button"
                onClick={() => setStep("account")}
              >
                Back
              </button>
              <button
                className="button button-dark"
                type="submit"
                disabled={pending}
              >
                {pending ? "Creating account..." : "Create account"}
              </button>
            </div>
          </fieldset>
        </form>
      )}
    </AuthShell>
  );
}
