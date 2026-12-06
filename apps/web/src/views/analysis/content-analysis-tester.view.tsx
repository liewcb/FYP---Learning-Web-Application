"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import type {
  ContentAnalysisFormState,
  SavedContentAnalysis,
  SectionProgress,
} from "@/models/analysis/content-analysis.model";
import type {
  DocumentStudySource,
  DocumentStudySourceOption,
} from "@/models/document/document.model";
import { AnalysisDetailsView } from "@/views/analysis/analysis-details.view";
import { StudyGuideView, type SectionQuizAction } from "@/views/analysis/study-guide.view";

interface ContentAnalysisTesterProps {
  readonly source: DocumentStudySource | null;
  readonly availableSources: readonly DocumentStudySourceOption[];
  readonly savedAnalysis: SavedContentAnalysis | null;
  /** "Quiz me on this section" and section progress, for uploaded documents. */
  readonly sectionQuizAction?: SectionQuizAction;
  readonly sectionProgress?: readonly SectionProgress[];
  readonly action: (
    state: ContentAnalysisFormState,
    formData: FormData,
  ) => Promise<ContentAnalysisFormState>;
}

type SourceMode = "upload" | "paste";
type ResultTab = "guide" | "map" | "details";

const analysedDateFormatter = new Intl.DateTimeFormat("en-MY", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kuala_Lumpur",
});

function formatAnalysedAt(value: string): string | null {
  const time = Date.parse(value);

  return Number.isNaN(time) ? null : analysedDateFormatter.format(new Date(time));
}

/**
 * The analysis workspace: a slim bar to choose a material and analyse it,
 * then the results across the full width so the study guide is easy to read.
 */
export function ContentAnalysisTester({
  action,
  source,
  availableSources,
  savedAnalysis,
  sectionQuizAction,
  sectionProgress,
}: ContentAnalysisTesterProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const [mode, setMode] = useState<SourceMode>(
    source || availableSources.length > 0 ? "upload" : "paste",
  );
  const [tab, setTab] = useState<ResultTab>("guide");
  const router = useRouter();
  const pastedText = state.values?.text ?? "";
  // After a new sign-in, the Server Action state is empty. The persisted
  // result restores the newest finished analysis for the selected document.
  const result = state.result ?? savedAnalysis?.result;
  const guide = result?.study_guide ?? null;
  const hasMap = Boolean(guide && guide.relations.length > 0);
  // Without a study guide only the details exist; without links, no map.
  const activeTab: ResultTab = !guide ? "details" : tab === "map" && !hasMap ? "guide" : tab;
  const saved = state.savedAnalysisId !== undefined || savedAnalysis !== null;
  const analysedAt = savedAnalysis ? formatAnalysedAt(savedAnalysis.completedAt) : null;
  const alreadyAnalysed = mode === "upload" && source !== null && savedAnalysis !== null;
  const canSubmit = mode === "paste" || source !== null;

  function chooseDocument(selectedId: string) {
    router.push(
      selectedId ? `/documents?documentId=${selectedId}#analysis` : "/documents#analysis",
    );
  }

  const submitButton = (
    <button
      className={alreadyAnalysed ? "button button-outline analysis-submit" : "button button-dark analysis-submit"}
      type="submit"
      disabled={pending || !canSubmit}
    >
      {pending
        ? "Analysing..."
        : alreadyAnalysed
          ? "Analyse again"
          : mode === "upload"
            ? "Analyse material"
            : "Analyse text"}
    </button>
  );

  const tabs: { readonly key: ResultTab; readonly label: string; readonly shown: boolean }[] = [
    { key: "guide", label: "Study guide", shown: guide !== null },
    { key: "map", label: "Concept map", shown: hasMap },
    { key: "details", label: "Analysis details", shown: true },
  ];

  return (
    <section id="analysis" className="analysis-workspace" aria-labelledby="analysis-title">
      <form className="module-card analysis-form analysis-bar" action={formAction} noValidate>
        <div className="analysis-bar-head">
          <span className="module-icon blue" aria-hidden="true">✦</span>
          <div className="analysis-bar-title">
            <h2 id="analysis-title">Analyse a document</h2>
            <p>A study guide with the main ideas in order, key points and a glossary.</p>
          </div>
          <div className="source-switch analysis-bar-switch" role="tablist" aria-label="Material source">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "upload"}
              className={mode === "upload" ? "active" : ""}
              onClick={() => setMode("upload")}
            >
              My uploads
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "paste"}
              className={mode === "paste" ? "active" : ""}
              onClick={() => setMode("paste")}
            >
              Paste text
            </button>
          </div>
        </div>

        {state.error ? <p className="form-alert" role="alert">{state.error}</p> : null}
        {state.success ? <p className="form-notice" role="status">{state.success}</p> : null}
        {state.notice ? <p className="quiz-local-note" role="status">{state.notice}</p> : null}

        {mode === "upload" ? (
          availableSources.length > 0 ? (
            <div className="analysis-bar-row">
              <div className="form-field document-source-picker">
                <label htmlFor="analysis-document-source">Material</label>
                <select
                  id="analysis-document-source"
                  value={source?.id.toString() ?? ""}
                  disabled={pending}
                  onChange={(event) => chooseDocument(event.target.value)}
                >
                  <option value="">Choose a document…</option>
                  {availableSources.map((document) => (
                    <option key={document.id} value={document.id}>
                      {document.title}
                    </option>
                  ))}
                </select>
              </div>
              {source ? <input type="hidden" name="documentId" value={source.id} /> : null}
              {submitButton}
              <p className={`analysis-bar-meta${source && savedAnalysis ? " done" : ""}`}>
                {source ? (
                  <>
                    {source.fileName} · {source.sentenceCount} sentences ·{" "}
                    <strong>
                      {savedAnalysis ? `Analysed${analysedAt ? ` ${analysedAt}` : ""}` : "Not analysed yet"}
                    </strong>
                  </>
                ) : (
                  "Only Ready documents are listed."
                )}
              </p>
            </div>
          ) : (
            <div className="analysis-no-sources">
              <strong>No ready documents yet</strong>
              <p>Nothing is ready yet. Upload a note above, or paste text.</p>
            </div>
          )
        ) : null}

        {/* Kept mounted so pasted text survives switching tabs; disabled
            fields are not submitted. */}
        <div className="form-field analysis-paste" hidden={mode !== "paste"}>
          <label htmlFor="analysis-text">Learning content</label>
          <textarea
            id="analysis-text"
            name="text"
            rows={6}
            defaultValue={pastedText}
            placeholder="Paste a few paragraphs from your lecture notes..."
            maxLength={100_000}
            disabled={pending || mode !== "paste"}
            required
          />
          <div className="analysis-paste-footer">
            <p className="field-hint">Pasted text is not saved.</p>
            {mode === "paste" ? submitButton : null}
          </div>
        </div>

        {pending ? (
          <p className="pending-note" role="status">
            Usually 10–30 seconds while the study guide is written. The first run takes longer.
          </p>
        ) : null}
      </form>

      <div className="analysis-results" aria-live="polite">
        {result ? (
          <>
            <div className="result-heading analysis-result-heading">
              <div>
                <p className="section-kicker">
                  {saved ? "Saved analysis" : "Analysis complete"}
                  {saved && analysedAt ? ` · ${analysedAt}` : ""}
                </p>
                <h2>{guide ? "Your study guide" : `${result.sentence_count} sentences understood`}</h2>
                <p>
                  {guide
                    ? `${guide.sections.length} ${guide.sections.length === 1 ? "section" : "sections"}${
                        guide.glossary.length > 0 ? ` · ${guide.glossary.length} glossary terms` : ""
                      } · from ${result.sentence_count} sentences`
                    : "Keywords, key sentences, topics and concepts found by the NLP models."}
                </p>
              </div>
              {tabs.filter((item) => item.shown).length > 1 ? (
                <div className="source-switch analysis-tabs" role="tablist" aria-label="Analysis views">
                  {tabs
                    .filter((item) => item.shown)
                    .map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === item.key}
                        className={activeTab === item.key ? "active" : ""}
                        onClick={() => setTab(item.key)}
                      >
                        {item.label}
                      </button>
                    ))}
                </div>
              ) : null}
            </div>

            {guide ? (
              <div hidden={activeTab === "details"}>
                <StudyGuideView
                  guide={guide}
                  layout="reading"
                  view={activeTab === "map" ? "map" : "guide"}
                  // Section quizzes need a saved analysis of an uploaded document.
                  documentId={saved && mode === "upload" && source ? source.id : undefined}
                  rootLabel={source?.title}
                  sectionQuizAction={sectionQuizAction}
                  progress={state.result ? [] : sectionProgress}
                />
              </div>
            ) : (
              <p className="quiz-local-note" role="status">
                No study guide was written for this analysis, so the detailed results are shown. Press
                Analyse again to create one.
              </p>
            )}

            <div hidden={activeTab !== "details"}>
              <AnalysisDetailsView result={result} />
            </div>
          </>
        ) : (
          <div className="result-empty">
            <span aria-hidden="true">◎</span>
            <h2>Your analysis will appear here</h2>
            <p>
              Choose a document and press Analyse to get a study guide with its main ideas, key
              points and a glossary.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
