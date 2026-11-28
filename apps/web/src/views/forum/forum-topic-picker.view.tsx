"use client";

import { useActionState, useState } from "react";

import {
  maxPickedTopics,
  starterForumTopics,
  type ForumTopicCount,
} from "@/models/forum/forum.model";
import type { ForumFollowTopicAction } from "@/views/forum/forum-topics.view";

interface ForumTopicPickerProps {
  readonly popularTopics: readonly ForumTopicCount[];
  /** Follows every selected topic at once. */
  readonly action: ForumFollowTopicAction;
}

/**
 * First visit to For you: the student picks the topics their feed is built
 * from, like choosing interests when joining YouTube or Instagram.
 */
export function ForumTopicPicker({ popularTopics, action }: ForumTopicPickerProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const counts = new Map(popularTopics.map((item) => [item.topic, item.threadCount]));
  // Topics students already post about come first, then general starters.
  const options = [
    ...new Set([...popularTopics.map((item) => item.topic), ...starterForumTopics]),
  ].slice(0, 18);
  const full = selected.length >= maxPickedTopics;

  function toggle(topic: string) {
    setSelected((current) =>
      current.includes(topic)
        ? current.filter((item) => item !== topic)
        : current.length >= maxPickedTopics
          ? current
          : [...current, topic],
    );
  }

  return (
    <form className="forum-topic-picker" action={formAction}>
      <span className="forum-topic-picker-icon" aria-hidden="true">✦</span>
      <h2>What do you want to see?</h2>
      <p>
        Pick a few topics to build your For you feed. You can change them any time with{" "}
        <strong>Manage topics</strong>.
      </p>

      <div className="forum-topic-picker-options" role="group" aria-label="Topics">
        {options.map((topic) => {
          const on = selected.includes(topic);

          return (
            <button
              key={topic}
              type="button"
              className={`forum-chip${on ? " active" : ""}`}
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => toggle(topic)}
            >
              {on ? "✓ " : ""}#{topic}
              {counts.get(topic) ? <small>{counts.get(topic)}</small> : null}
            </button>
          );
        })}
      </div>

      {selected.map((topic) => (
        <input key={topic} type="hidden" name="topics" value={topic} />
      ))}

      <label className="forum-topic-picker-custom" htmlFor="forum-picker-custom">
        Something else?
        <input
          id="forum-picker-custom"
          name="customTopics"
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          placeholder="Type topics, separated by commas"
          maxLength={200}
        />
      </label>

      {state.error ? (
        <p className="field-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <button
        className="button button-dark"
        type="submit"
        disabled={pending || (selected.length === 0 && !custom.trim())}
      >
        {pending
          ? "Building your feed..."
          : selected.length > 0
            ? `Build my feed (${selected.length})`
            : "Build my feed"}
      </button>
    </form>
  );
}
