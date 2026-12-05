"use client";

import { useActionState, useEffect, useState } from "react";

import type {
  SectionProgress,
  SectionQuizFormState,
  StudyGuide,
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
}

const progressLabels: Record<SectionProgress["level"], string> = {
  mastered: "✓ Mastered",
  on_track: "On track",
  needs_review: "Needs review",
};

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
}: StudyGuideViewProps) {
  useOpenSectionFromHash();
  const progressBySection = new Map(progress.map((item) => [item.sectionIndex, item]));
  const [view, setView] = useState<"guide" | "map">("guide");
  const hasMap = guide.relations.length > 0;

  return (
    <div className="study-guide">
      {guide.overview ? <p className="study-guide-overview">{guide.overview}</p> : null}

      {hasMap ? (
        <div className="source-switch study-guide-switch" role="tablist" aria-label="Study guide view">
          <button
            type="button"
            role="tab"
            aria-selected={view === "guide"}
            className={view === "guide" ? "active" : ""}
            onClick={() => setView("guide")}
          >
            Study guide
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "map"}
            className={view === "map" ? "active" : ""}
            onClick={() => setView("map")}
          >
            Concept map
          </button>
        </div>
      ) : null}

      {view === "map" && hasMap ? <ConceptMapView guide={guide} rootLabel={rootLabel ?? "This material"} /> : null}

      <div className="study-guide-content" hidden={view === "map" && hasMap}>
        <nav className="study-guide-contents" aria-label="Study order">
          <h3>Study order</h3>
          <ol>
            {guide.sections.map((section, index) => (
              <li key={`${index}-${section.title}`}>
                <a href={`#study-section-${index + 1}`}>{section.title}</a>
              </li>
            ))}
          </ol>
        </nav>

        {guide.sections.map((section, index) => (
          <details
            key={`${index}-${section.title}`}
            id={`study-section-${index + 1}`}
            className="study-guide-section"
            open={index === 0}
          >
            <summary>
              <span className="study-guide-step" aria-hidden="true">{index + 1}</span>
              <span className="study-guide-title">
                <strong>{section.title}</strong>
                <small>
                  {section.key_points.length} key{" "}
                  {section.key_points.length === 1 ? "point" : "points"}
                  {section.self_check.length > 0 ? " · self-check" : ""}
                </small>
              </span>
              <SectionProgressBadge progress={progressBySection.get(index)} />
            </summary>

            <div className="study-guide-body">
              {section.summary ? <p className="study-guide-summary">{section.summary}</p> : null}

              <ul className="study-guide-points">
                {section.key_points.map((point) => (
                  <li key={point.text}>
                    <p>{point.text}</p>
                    <details className="study-guide-source">
                      <summary>From your material</summary>
                      {point.sources.map((source) => (
                        <blockquote key={source.index}>
                          {onSentence ? (
                            <button
                              className="analysis-sentence-link"
                              type="button"
                              onClick={() => onSentence(source.index)}
                            >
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

              {section.key_terms.length > 0 ? (
                <div className="study-guide-terms">
                  <h4>Terms to know</h4>
                  <div className="concept-list">
                    {section.key_terms.map((term) => <span key={term}>{term}</span>)}
                  </div>
                </div>
              ) : null}

              {documentId !== undefined && sectionQuizAction ? (
                <SectionQuizButton
                  documentId={documentId}
                  sectionIndex={index}
                  action={sectionQuizAction}
                />
              ) : null}

              {section.self_check.length > 0 ? (
                <div className="study-guide-check">
                  <h4>Check yourself</h4>
                  {section.self_check.map((check) => (
                    <details key={check.question}>
                      <summary>{check.question}</summary>
                      <p>{check.answer}</p>
                    </details>
                  ))}
                </div>
              ) : null}
            </div>
          </details>
        ))}

        {guide.glossary.length > 0 ? (
          <section className="study-guide-glossary" aria-labelledby="study-glossary-title">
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
        ) : null}
      </div>
    </div>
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
