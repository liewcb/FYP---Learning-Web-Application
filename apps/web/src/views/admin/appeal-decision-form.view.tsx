"use client";

import { useActionState, useState } from "react";

import { appealRules, type ReportDecisionState } from "@/models/reports/report.model";
import type { ReportDecisionAction } from "@/views/admin/report-decision-form.view";

interface AppealDecisionFormProps {
  readonly appealId: number;
  /** What accepting does to the content, if anything. */
  readonly restoreNote: string | null;
  /** The student is suspended; accepting does not reactivate the account. */
  readonly suspendedName: string | null;
  readonly action: ReportDecisionAction;
}

/** Accept (reverse the decision) or reject an appeal; the student sees the reply. */
export function AppealDecisionForm({ appealId, restoreNote, suspendedName, action }: AppealDecisionFormProps) {
  const [state, formAction, pending] = useActionState<ReportDecisionState, FormData>(action, {});
  const [decision, setDecision] = useState<"accept" | "reject" | null>(null);

  if (state.notice) {
    return (
      <p className="report-decision-notice" role="status">
        {state.notice}
      </p>
    );
  }

  return (
    <form className="report-decision" action={formAction}>
      <input type="hidden" name="appealId" value={appealId} />

      <fieldset>
        <legend>Decision on the appeal</legend>
        <label className="report-decision-option">
          <input
            type="radio"
            name="decision"
            value="accept"
            checked={decision === "accept"}
            onChange={() => setDecision("accept")}
          />
          <span>Accept: reverse the decision</span>
        </label>
        <label className="report-decision-option">
          <input
            type="radio"
            name="decision"
            value="reject"
            checked={decision === "reject"}
            onChange={() => setDecision("reject")}
          />
          <span>Reject: the decision stands</span>
        </label>
      </fieldset>

      {decision === "accept" ? (
        <p className="report-appeal-note">
          {restoreNote ? `${restoreNote} ` : ""}
          {suspendedName
            ? `${suspendedName} stays suspended until an administrator reactivates the account in User management. `
            : ""}
          The reporters will see their reports as “Reversed on appeal”.
        </p>
      ) : null}

      <label className="report-decision-field" htmlFor={`appeal-${appealId}-response`}>
        <span>Reply to the student {decision === "reject" ? "(required)" : "(optional)"}</span>
        <textarea
          id={`appeal-${appealId}-response`}
          name="response"
          rows={3}
          maxLength={appealRules.responseMax}
          required={decision === "reject"}
          placeholder={
            decision === "reject"
              ? "Why the decision stands, in words the student will understand."
              : "Anything the student should know."
          }
        />
        <small>Shown to the student with the outcome. Who reported them is never shown.</small>
      </label>

      {state.error ? (
        <p className="field-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <button
        className={decision === "reject" ? "button chat-button-danger" : "button button-dark"}
        type="submit"
        disabled={pending || decision === null}
      >
        {pending ? "Saving..." : decision === "accept" ? "Accept appeal" : decision === "reject" ? "Reject appeal" : "Choose a decision"}
      </button>
    </form>
  );
}
