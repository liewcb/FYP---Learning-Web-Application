"use client";

import { useState } from "react";

import type { TwoStepStatus } from "@/models/auth/two-step.model";
import {
  TwoStepSetup,
  type TwoStepConfirmAction,
  type TwoStepStartAction,
} from "@/views/auth/two-step-setup.view";

const dateFormat = new Intl.DateTimeFormat("en-MY", {
  timeZone: "Asia/Kuala_Lumpur",
  day: "numeric",
  month: "short",
  year: "numeric",
});

interface TwoStepSettingsProps {
  readonly status: TwoStepStatus;
  readonly startAction: TwoStepStartAction;
  readonly confirmAction: TwoStepConfirmAction;
}

/** Admin profile: two-step status and moving it to a new phone. */
export function TwoStepSettings({ status, startAction, confirmAction }: TwoStepSettingsProps) {
  const [moving, setMoving] = useState(false);

  return (
    <section className="profile-card two-step-card" aria-labelledby="two-step-title">
      <h2 id="two-step-title">Two-step verification</h2>
      <p className="profile-card-intro">
        Each time you log in, you also enter a 6-digit code from the authenticator app on your
        phone.
      </p>
      <dl className="account-details">
        <div>
          <dt>Status</dt>
          <dd>
            <span className={`status-pill ${status.enabled ? "active" : "suspended"}`}>
              {status.enabled ? "on" : "off"}
            </span>
          </dd>
        </div>
        {status.since ? (
          <div>
            <dt>Phone linked</dt>
            <dd>{dateFormat.format(new Date(status.since))}</dd>
          </div>
        ) : null}
      </dl>

      {moving ? (
        <TwoStepSetup
          mode="replace"
          startAction={startAction}
          confirmAction={confirmAction}
          onCancel={() => setMoving(false)}
        />
      ) : (
        <div className="two-step-actions">
          <button className="button button-outline" type="button" onClick={() => setMoving(true)}>
            Move to a new phone
          </button>
        </div>
      )}
    </section>
  );
}
