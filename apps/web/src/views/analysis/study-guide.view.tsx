"use client";

import { useActionState, useEffect, useState, type SyntheticEvent } from "react";

import type {
  SectionProgress,
  SectionQuizFormState,
  StudyGuide,
  StudyGuideSection,
} from "@/models/analysis/content-analysis.model";
import { ConceptMapView } from "@/views/analysis/concept-map.view";

export type SectionQuizAction = (
  state: SectionQuizFormState,
  formData: FormData,
) => Promise<SectionQuizFormState>;

interface StudyGuideViewProps {
  readonly guide: StudyGuide;
  /** Saved analyses of an uploaded document can make section quizzes. */
  readonly documentId?: number;
  readonly sectionQuizAction?: SectionQuizAction;
  readonly progress?: readonly SectionProgress[];
  /** Top box of the concept map, usually the document title. */
  readonly rootLabel?: string;
  /** When given, source sentences become buttons that open them in the reader. */
  readonly onSentence?: (sentenceIndex: number) => void;
  /**
   * "stacked" (default) fits a narrow column or a dialog, with its own guide /
   * map switch. "reading" is for a full-width page: a sticky study-order rail
   * beside a wide reading column, with the parent choosing the view.
   */
  readonly layout?: "stacked" | "reading";
  /** Reading layout only: which view the parent's tabs show. */
  readonly view?: "guide" | "map";
}

const progressLabels: Record<SectionProgress["level"], string> = {
  mastered: "✓ Mastered",
  on_track: "On track",
  needs_review: "Needs review",
};

const sectionId = (index: number) => `study-section-${index + 1}`;

/** Opens and scrolls to the section named in the address (#study-section-2). */
function useOpenSectionFromHash() {
  useEffect(() => {
    function open() {
      const match = /^#study-section-\d+$/.test(window.location.hash)
        ? document.getElementById(window.location.hash.slice(1))
        : null;

      if (match instanceof HTMLDetailsElement) {
        match.open = true;
        match.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
}

/** The section nearest the top of the screen, for the reading rail. */
function useActiveSection(count: number, enabled: boolean): number {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!enabled || count === 0) {
      return;
    }

    const visible = new Set<number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = Number((entry.target as HTMLElement).dataset.sectionIndex);

          if (entry.isIntersecting) {
            visible.add(index);
          } else {
            visible.delete(index);
          }
        }

        if (visible.size > 0) {
          setActive(Math.min(...visible));
        }
      },
      // Below the sticky top bar, in the upper part of the screen.
      { rootMargin: "-96px 0px -55% 0px" },
    );

    for (let index = 0; index < count; index += 1) {
      const element = document.getElementById(sectionId(index));

      if (element) {
        observer.observe(element);
      }
    }

    return () => observer.disconnect();
  }, [count, enabled]);

  return active;
}

/**
 * Gemini study notes: an overview, one section per main idea in study order,
 * and a glossary. Each key point can be expanded to show the sentences from
 * the student's material that it is based on.
 */
export function StudyGuideView({
  guide,
  documentId,
  sectionQuizAction,
  progress = [],
  rootLabel,
  onSentence,
  layout = "stacked",
  view: chosenView,
}: StudyGuideViewProps) {
  useOpenSectionFromHash();
  const reading = layout === "reading";
  const progressBySection = new Map(progress.map((item) => [item.sectionIndex, item]));
  const [ownView, setOwnView] = useState<"guide" | "map">("guide");
  const hasMap = guide.relations.length > 0;
  const view = reading ? (chosenView ?? "guide") : ownView;
  const showMap = view === "map" && hasMap;
  // Which sections are open; the first one starts open.
  const [openSections, setOpenSections] = useState<ReadonlySet<number>>(() => new Set([0]));
  const activeSection = useActiveSection(guide.sections.length, reading && !showMap);
  const allOpen = openSections.size === guide.sections.length;

  function toggled(index: number, event: SyntheticEvent<HTMLDetailsElement>) {
    const open = event.currentTarget.open;

    setOpenSections((current) => {
      if (current.has(index) === open) {
        return current;
      }

      const next = new Set(current);

      if (open) {
        next.add(index);
      } else {
        next.delete(index);
      }

      return next;
    });
  }

  const sectionCards = guide.sections.map((section, index) => (
    <SectionCard
      key={`${index}-${section.title}`}
      section={section}
      index={index}
      open={openSections.has(index)}
      onToggle={(event) => toggled(index, event)}
      progress={progressBySection.get(index)}
      reading={reading}
      documentId={documentId}
      sectionQuizAction={sectionQuizAction}
      onSentence={onSentence}
    />
  ));

  const glossary =
    guide.glossary.length > 0 ? (
      <section id="study-glossary" className="study-guide-glossary" aria-labelledby="study-glossary-title">
        <h3 id="study-glossary-title">Glossary</h3>
        <dl>
          {guide.glossary.map((entry) => (
            <div key={entry.term}>
              <dt>{entry.term}</dt>
              <dd>{entry.definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    ) : null;

  if (reading) {
    return (
      <div className="study-guide reading">
        {showMap ? <ConceptMapView guide={guide} rootLabel={rootLabel ?? "This material"} /> : null}

        <div className="study-guide-reading" hidden={showMap}>
          <nav className="study-guide-rail" aria-label="Study order">
            <h3>Study order</h3>
            <ol>
              {guide.sections.map((section, index) => {
                const sectionProgress = progressBySection.get(index);

                return (
                  <li key={`${index}-${section.title}`}>
                    <a
                      href={`#${sectionId(index)}`}
                      aria-current={activeSection === index ? "true" : undefined}
                    >
                      <span className="study-guide-rail-step" aria-hidden="true">{index + 1}</span>
                      <span className="study-guide-rail-title">{section.title}</span>
                      {sectionProgress ? (
                        <span
                          className={`study-guide-rail-dot ${sectionProgress.level}`}
                          title={progressLabels[sectionProgress.level]}
                          aria-label={progressLabels[sectionProgress.level]}
                        />
                      ) : null}
                    </a>
                  </li>
                );
              })}
            </ol>
            <div className="study-guide-rail-footer">
              {guide.glossary.length > 0 ? (
                <a href="#study-glossary">Glossary · {guide.glossary.length} terms</a>
              ) : null}
              <button
                className="text-action"
                type="button"
                onClick={() =>
                  setOpenSections(allOpen ? new Set() : new Set(guide.sections.map((_, index) => index)))
                }
              >
                {allOpen ? "Collapse all" : "Expand all"}
              </button>
            </div>
          </nav>

          <div className="study-guide-main">
            {guide.overview ? <p className="study-guide-overview">{guide.overview}</p> : null}
            {sectionCards}
            {glossary}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="study-guide">
      {guide.overview ? <p className="study-guide-overview">{guide.overview}</p> : null}

      {hasMap ? (
        <div className="source-switch study-guide-switch" role="tablist" aria-label="Study guide view">
          <button
            type="button"
            role="tab"
            aria-selected={ownView === "guide"}
            className={ownView === "guide" ? "active" : ""}
            onClick={() => setOwnView("guide")}
          >
            Study guide
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={ownView === "map"}
            className={ownView === "map" ? "active" : ""}
            onClick={() => setOwnView("map")}
          >
            Concept map
          </button>
        </div>
      ) : null}

      {showMap ? <ConceptMapView guide={guide} rootLabel={rootLabel ?? "This material"} /> : null}

      <div className="study-guide-content" hidden={showMap}>
        <nav className="study-guide-contents" aria-label="Study order">
          <h3>Study order</h3>
          <ol>
            {guide.sections.map((section, index) => (
              <li key={`${index}-${section.title}`}>
                <a href={`#${sectionId(index)}`}>{section.title}</a>
              </li>
            ))}
          </ol>
        </nav>

        {sectionCards}
        {glossary}
      </div>
    </div>
  );
}

function SectionCard({
  section,
  index,
  open,
  onToggle,
  progress,
  reading,
  documentId,
  sectionQuizAction,
  onSentence,
}: {
  readonly section: StudyGuideSection;
  readonly index: number;
  readonly open: boolean;
  readonly onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => void;
  readonly progress?: SectionProgress;
  readonly reading: boolean;
  readonly documentId?: number;
  readonly sectionQuizAction?: SectionQuizAction;
  readonly onSentence?: (sentenceIndex: number) => void;
}) {
  const points = (
    <ul className="study-guide-points">
      {section.key_points.map((point) => (
        <li key={point.text}>
          <p>{point.text}</p>
          <details className="study-guide-source">
            <summary>From your material</summary>
            {point.sources.map((source) => (
              <blockquote key={source.index}>
                {onSentence ? (
                  <button className="analysis-sentence-link" type="button" onClick={() => onSentence(source.index)}>
                    {source.text}
                  </button>
                ) : (
                  source.text
                )}
              </blockquote>
            ))}
          </details>
        </li>
      ))}
    </ul>
  );

  const terms =
    section.key_terms.length > 0 ? (
      <div className="study-guide-terms">
        <h4>Terms to know</h4>
        <div className="concept-list">
          {section.key_terms.map((term) => <span key={term}>{term}</span>)}
        </div>
      </div>
    ) : null;

  const quiz =
    documentId !== undefined && sectionQuizAction ? (
      <SectionQuizButton documentId={documentId} sectionIndex={index} action={sectionQuizAction} />
    ) : null;

  const check =
    section.self_check.length > 0 ? (
      <div className="study-guide-check">
        <h4>Check yourself</h4>
        {section.self_check.map((item) => (
          <details key={item.question}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    ) : null;

  const hasSide = Boolean(terms || quiz || check);

  return (
    <details
      id={sectionId(index)}
      data-section-index={index}
      className="study-guide-section"
      open={open}
      onToggle={onToggle}
    >
      <summary>
        <span className="study-guide-step" aria-hidden="true">{index + 1}</span>
        <span className="study-guide-title">
          <strong>{section.title}</strong>
          <small>
            {section.key_points.length} key {section.key_points.length === 1 ? "point" : "points"}
            {section.self_check.length > 0 ? " · self-check" : ""}
          </small>
        </span>
        <SectionProgressBadge progress={progress} />
      </summary>

      <div className="study-guide-body">
        {section.summary ? <p className="study-guide-summary">{section.summary}</p> : null}

        {reading ? (
          // Wide screens: the points to read on the left, things to do on the right.
          <div className={hasSide ? "study-guide-body-grid" : undefined}>
            {points}
            {hasSide ? (
              <aside className="study-guide-side" aria-label={`Practise: ${section.title}`}>
                {terms}
                {quiz}
                {check}
              </aside>
            ) : null}
          </div>
        ) : (
          <>
            {points}
            {terms}
            {quiz}
            {check}
          </>
        )}
      </div>
    </details>
  );
}

function SectionProgressBadge({ progress }: { readonly progress?: SectionProgress }) {
  if (!progress) {
    return null;
  }

  return (
    <span
      className={`study-guide-progress ${progress.level}`}
      title={`${progress.correct} of ${progress.total} recent quiz questions correct`}
    >
      {progressLabels[progress.level]}
    </span>
  );
}

function SectionQuizButton({
  documentId,
  sectionIndex,
  action,
}: {
  readonly documentId: number;
  readonly sectionIndex: number;
  readonly action: SectionQuizAction;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [started, setStarted] = useState(false);

  return (
    <form className="study-guide-quiz" action={formAction} onSubmit={() => setStarted(true)}>
      <input type="hidden" name="documentId" value={documentId} />
      <input type="hidden" name="sectionIndex" value={sectionIndex} />
      <button className="button button-outline" type="submit" disabled={pending}>
        {pending ? "Writing 5 questions..." : "Quiz me on this section"}
      </button>
      {pending && started ? (
        <span className="field-hint" role="status">
          This takes about 10–20 seconds. The quiz opens when it is ready.
        </span>
      ) : null}
      {state.error ? (
        <span className="field-error" role="alert">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}
