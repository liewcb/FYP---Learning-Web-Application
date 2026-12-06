"use client";

import Link from "next/link";
import { useActionState } from "react";

import {
  forumHref,
  type ForumFeedScope,
  type ForumTopicCount,
  type ForumTopicFollowState,
} from "@/models/forum/forum.model";

export type ForumFollowTopicAction = (
  state: ForumTopicFollowState,
  formData: FormData,
) => Promise<ForumTopicFollowState>;

interface ForumTopicsViewProps {
  readonly scope: ForumFeedScope;
  readonly followedTopics: readonly string[];
  readonly popularTopics: readonly ForumTopicCount[];
  readonly followAction: ForumFollowTopicAction;
  readonly unfollowAction: (formData: FormData) => Promise<void>;
}

/** Followed topics, a box to follow any topic, and popular topics (Manage topics dialog). */
export function ForumTopicsView({
  scope,
  followedTopics,
  popularTopics,
  followAction,
  unfollowAction,
}: ForumTopicsViewProps) {
  const [state, formAction, pending] = useActionState(followAction, {});
  const followed = new Set(followedTopics);
  const popular = popularTopics.filter((item) => !followed.has(item.topic));

  function followButton(topic: string, label: string) {
    return (
      <form action={formAction}>
        <input type="hidden" name="topic" value={topic} />
        <button
          className="forum-follow-button"
          type="submit"
          disabled={pending}
          aria-label={`Follow ${topic}`}
        >
          {label}
        </button>
      </form>
    );
  }

  function unfollowButton(topic: string, label: string, className: string) {
    return (
      <form action={unfollowAction}>
        <input type="hidden" name="topic" value={topic} />
        <button className={className} type="submit" aria-label={`Unfollow ${topic}`}>
          {label}
        </button>
      </form>
    );
  }

  return (
    <section className="forum-topics" aria-label="Topics">
      {state.error ? (
        <p className="field-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="forum-topic-row">
        <span className="forum-topic-label">Following</span>
        {followedTopics.length > 0 ? (
          <ul>
            {followedTopics.map((topic) => (
              <li className="forum-topic-pill followed" key={topic}>
                <Link href={forumHref(scope, topic)}>
                  #{topic}
                </Link>
                {unfollowButton(topic, "×", "forum-unfollow-button")}
              </li>
            ))}
          </ul>
        ) : (
          <p className="forum-topic-empty">
            Nothing yet. Follow topics to personalise your For you feed.
          </p>
        )}
      </div>

      <form className="forum-topic-row forum-topic-search" action={formAction}>
        <label className="forum-topic-label" htmlFor="forum-follow-topic">
          Find
        </label>
        <input
          id="forum-follow-topic"
          name="topic"
          placeholder="Follow any topic, e.g. networking"
          maxLength={40}
          required
        />
        <button className="button button-outline" type="submit" disabled={pending}>
          {pending ? "Following..." : "Follow"}
        </button>
      </form>

      {popular.length > 0 ? (
        <div className="forum-topic-row">
          <span className="forum-topic-label">Popular</span>
          <ul>
            {popular.map((item) => (
              <li className="forum-topic-pill" key={item.topic}>
                <Link href={forumHref(scope, item.topic)}>
                  #{item.topic}
                  <small>{item.threadCount}</small>
                </Link>
                {followButton(item.topic, "+")}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
