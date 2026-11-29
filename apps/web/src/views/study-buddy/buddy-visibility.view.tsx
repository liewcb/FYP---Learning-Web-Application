"use client";

import { useId, useRef, useState } from "react";

import {
  buddyVisibilityMessages,
  buddyVisibilityText,
  type BuddyVisibilityState,
} from "@/models/peers/buddy-visibility.model";

export type BuddyVisibilityAction = (visible: boolean) => Promise<BuddyVisibilityState>;

interface BuddyVisibilitySwitchProps {
  /** As saved on the server when the page loaded. */
  readonly visible: boolean;
  readonly action: BuddyVisibilityAction;
  /** Without the explanation line, e.g. in a page header. */
  readonly compact?: boolean;
}

/**
 * An on/off switch for appearing in study-buddy recommendations. It flips at
 * once and saves in the background, one save at a time, so however quickly it
 * is flipped the last position is the one kept. If saving fails it goes back
 * to what was last saved.
 */
export function BuddyVisibilitySwitch({ visible: initial, action, compact = false }: BuddyVisibilitySwitchProps) {
  const switchId = useId();
  const hintId = useId();
  const [visible, setVisible] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wanted = useRef(initial);
  const saved = useRef(initial);
  const busy = useRef(false);

  async function save() {
    if (busy.current) {
      // The save in progress picks up the newest position when it finishes.
      return;
    }

    busy.current = true;
    setSaving(true);

    while (wanted.current !== saved.current) {
      const target = wanted.current;
      const state = await action(target).catch(
        (): BuddyVisibilityState => ({ error: buddyVisibilityMessages.failed }),
      );

      if (state.error) {
        wanted.current = saved.current;
        setVisible(saved.current);
        setError(state.error);
        break;
      }

      saved.current = target;
    }

    busy.current = false;
    setSaving(false);
  }

  function toggle() {
    const next = !visible;

    setVisible(next);
    setError(null);
    wanted.current = next;
    void save();
  }

  const hint = visible ? buddyVisibilityText.shown : buddyVisibilityText.hidden;

  return (
    <div className={compact ? "buddy-switch compact" : "buddy-switch"}>
      <button
        id={switchId}
        className="switch"
        type="button"
        role="switch"
        aria-checked={visible}
        aria-describedby={hintId}
        aria-busy={saving}
        onClick={toggle}
        title={compact ? hint : undefined}
      >
        <span className="switch-thumb" aria-hidden="true" />
      </button>
      <span className="buddy-switch-text">
        <label htmlFor={switchId}>{buddyVisibilityText.label}</label>
        <span id={hintId} className={compact ? "visually-hidden" : "buddy-switch-hint"}>
          {hint}
        </span>
        {error ? (
          <span className="buddy-switch-error" role="alert">
            {error}
          </span>
        ) : null}
      </span>
    </div>
  );
}
