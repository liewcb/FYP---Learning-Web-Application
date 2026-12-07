"use client";

import { useActionState, useState } from "react";

import { appealRules, type AppealFormState } from "@/models/reports/report.model";

export type ReportAppealAction = (
  state: AppealFormState,
  formData: FormData,
) => Promise<AppealFormState>;

interface ReportAppealFormProps {
  readonly reportId: number;
  readonly action: ReportAppealAction;
}

/** "Appeal this decision": one statement to the administrators. */
export function ReportAppealForm({ reportId, action }: ReportAppealFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const [open, setOpen] = useState(false);
  const [statement, setStatement] = useState("");
  const length = statement.trim().length;
  const fieldId = `appeal-${reportId}`;

  if (state.notice) {
    return (
      <p className="report-decision-notice" role="status">
        {state.notice}
      </p>
    );
  }

  if (!open) {
    return (
      <div className="report-appeal-cta">
        <p>Think this decision is wrong?</p>
        <button className="button button-outline" type="button" onClick={() => setOpen(true)}>
          Appeal this decision
        </button>
      </div>
    );
  }

  return (
    <form className="report-appeal-form" action={formAction}>
      <input type="hidden" name="reportId" value={reportId} />

      <label className="report-decision-field" htmlFor={fieldId}>
        <span>Your statement to the administrators</span>
        <textarea
          id={fieldId}
          name="statement"
          rows={4}
          minLength={appealRules.statementMin}
          maxLength={appealRules.statementMax}
          required
          autoFocus
          value={statement}
          onChange={(event) => setStatement(event.target.value)}
          aria-describedby={`${fieldId}-hint`}
          placeholder="Explain why the decision should be cancelled, for example what the post meant or where the material came from."
        />
        <small id={`${fieldId}-hint`}>
          An administrator reviews the decision again and replies here. You can appeal each decision
          once. <span className="report-appeal-count">{length}/{appealRules.statementMax}</span>
        </small>
      </label>

      {state.error ? (
        <p className="field-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="report-appeal-actions">
        <button
          className="button button-dark"
          type="submit"
          disabled={pending || length < appealRules.statementMin}
        >
          {pending ? "Sending..." : "Send appeal"}
        </button>
        <button
          className="button button-outline"
          type="button"
          onClick={() => {
            setOpen(false);
            setStatement("");
          }}
          disabled={pending}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
