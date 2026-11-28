"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useRef, useState, type MouseEvent } from "react";

import {
  forumHref,
  type ForumFeedScope,
  type ForumTopicChip,
  type ForumTopicCount,
} from "@/models/forum/forum.model";
import { ForumTopicsView, type ForumFollowTopicAction } from "@/views/forum/forum-topics.view";

interface ForumTopicBarProps {
  readonly scope: ForumFeedScope;
  readonly activeTopic: string | null;
  readonly chips: readonly ForumTopicChip[];
  readonly followedTopics: readonly string[];
  readonly popularTopics: readonly ForumTopicCount[];
  readonly followAction: ForumFollowTopicAction;
  readonly unfollowAction: (formData: FormData) => Promise<void>;
}

const chipTitles: Record<ForumTopicChip["kind"], string> = {
  followed: "A topic you follow",
  learned: "Picked up from your activity",
  popular: "Popular in the forum",
};

/**
 * YouTube-style topic chips above the feed. "All" clears the filter, each
 * chip filters the current feed to one topic, and "Manage topics" opens a
 * dialog to follow, unfollow or find topics.
 */
export function ForumTopicBar({
  scope,
  activeTopic,
  chips,
  followedTopics,
  popularTopics,
  followAction,
  unfollowAction,
}: ForumTopicBarProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });
  const [followState, followFormAction, followPending] = useActionState(followAction, {});
  const following = activeTopic !== null && followedTopics.includes(activeTopic);
  // A topic opened from a post may not be in the bar yet; show it first.
  const shown =
    activeTopic && !chips.some((chip) => chip.topic === activeTopic)
      ? [{ topic: activeTopic, kind: "popular" as const }, ...chips]
      : chips;

  const measure = useCallback(() => {
    const element = scroller.current;

    if (element) {
      setOverflow({
        left: element.scrollLeft > 4,
        right: element.scrollLeft + element.clientWidth < element.scrollWidth - 4,
      });
    }
  }, []);

  useEffect(() => {
    const element = scroller.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [measure]);

  // Opening a topic from inside the dialog navigates; close it afterwards.
  useEffect(() => {
    dialog.current?.close();
  }, [activeTopic]);

  function scrollBy(direction: 1 | -1) {
    scroller.current?.scrollBy({ left: direction * 280, behavior: "smooth" });
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      dialog.current?.close();
    }
  }

  return (
    <div className="forum-topic-bar-wrap">
      <div className="forum-topic-bar">
        <div className="forum-topic-scroll-area">
          {overflow.left ? (
            <button
              className="forum-topic-arrow left"
              type="button"
              onClick={() => scrollBy(-1)}
              aria-label="Scroll topics left"
            >
              ‹
            </button>
          ) : null}

          <div className="forum-topic-scroller" ref={scroller} onScroll={measure}>
            <Link
              className={`forum-chip${activeTopic ? "" : " active"}`}
              href={forumHref(scope, null)}
              aria-current={activeTopic ? undefined : "page"}
            >
              All
            </Link>
            {shown.map((chip) => (
              <Link
                key={chip.topic}
                className={`forum-chip ${chip.kind}${chip.topic === activeTopic ? " active" : ""}`}
                href={forumHref(scope, chip.topic)}
                aria-current={chip.topic === activeTopic ? "page" : undefined}
                title={chipTitles[chip.kind]}
              >
                #{chip.topic}
                {chip.kind === "learned" ? (
                  <span className="forum-chip-mark" aria-label="from your activity">
                    ✦
                  </span>
                ) : null}
              </Link>
            ))}
          </div>

          {overflow.right ? (
            <button
              className="forum-topic-arrow right"
              type="button"
              onClick={() => scrollBy(1)}
              aria-label="Scroll topics right"
            >
              ›
            </button>
          ) : null}
        </div>

        <button
          className="forum-chip forum-chip-manage"
          type="button"
          onClick={() => dialog.current?.showModal()}
        >
          ⚙ Manage topics
        </button>
      </div>

      {activeTopic ? (
        <div className="forum-topic-active">
          <div>
            <span className="section-kicker">Topic</span>
            <h3>#{activeTopic}</h3>
          </div>
          <div className="forum-topic-active-actions">
            {following ? (
              <form action={unfollowAction}>
                <input type="hidden" name="topic" value={activeTopic} />
                <button className="forum-follow-button following" type="submit">
                  Following ✓
                </button>
              </form>
            ) : (
              <form action={followFormAction}>
                <input type="hidden" name="topic" value={activeTopic} />
                <button className="forum-follow-button" type="submit" disabled={followPending}>
                  + Follow topic
                </button>
              </form>
            )}
          </div>
          {followState.error ? (
            <p className="field-error" role="alert">
              {followState.error}
            </p>
          ) : null}
        </div>
      ) : null}

      <dialog
        className="chat-dialog forum-topics-dialog"
        ref={dialog}
        aria-labelledby="forum-topics-dialog-title"
        onClick={closeOnBackdrop}
      >
        <div className="chat-dialog-panel">
          <div className="forum-topics-dialog-heading">
            <h2 id="forum-topics-dialog-title">Manage topics</h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close">
              ×
            </button>
          </div>
          <p className="chat-dialog-note">
            For you shows posts with topics you follow, topics you are active in (✦) and posts
            from your study buddies.
          </p>
          <ForumTopicsView
            scope={scope}
            activeTopic={null}
            followedTopics={followedTopics}
            popularTopics={popularTopics}
            followAction={followAction}
            unfollowAction={unfollowAction}
          />
        </div>
      </dialog>
    </div>
  );
}
