import type { ContentAnalysisResult } from "@/models/analysis/content-analysis.model";
import { AnalysisQualityView } from "@/views/analysis/analysis-quality.view";

/**
 * What the NLP models found, for checking how the study guide was grounded:
 * evaluation figures, keywords, key sentences, topics and concepts.
 */
export function AnalysisDetailsView({ result }: { readonly result: ContentAnalysisResult }) {
  return (
    <div className="analysis-details-panel">
      {result.selection ? (
        <details className="analysis-selection">
          <summary>
            {result.selection.keyword_count} key terms · {result.selection.important_sentence_count} key
            sentences · {result.selection.topic_count} {result.selection.topic_count === 1 ? "topic" : "topics"}
            {result.selection.automatic ? ", sized automatically" : ""}
            <span>How were these chosen?</span>
          </summary>
          <ul>
            {result.selection.notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
        </details>
      ) : null}

      {result.quality ? <AnalysisQualityView quality={result.quality} /> : null}

      <div className="analysis-details-grid">
        <article className="result-card">
          <h3>Semantic keywords</h3>
          <div className="keyword-cloud">
            {result.semantic_keywords.map((keyword) => (
              <span key={`${keyword.method}-${keyword.term}`}>
                {keyword.term}
                <small>{Math.round(keyword.score * 100)}%</small>
              </span>
            ))}
          </div>
        </article>

        <article className="result-card">
          <h3>Concepts</h3>
          <div className="concept-list">
            {result.concepts.slice(0, 16).map((concept) => (
              <span key={`${concept.kind}-${concept.term}`}>{concept.term}</span>
            ))}
          </div>
        </article>

        <article className="result-card wide">
          <h3>Important sentences</h3>
          <ol className="important-sentence-list">
            {result.important_sentences.map((sentence) => (
              <li key={sentence.original_index}>{sentence.text}</li>
            ))}
          </ol>
        </article>

        <article className="result-card wide">
          <h3>Detected topics</h3>
          <div className="topic-grid">
            {result.topics.map((topic) => (
              <div key={`${topic.label}-${topic.sentence_indexes.join("-")}`}>
                <strong>{topic.label}</strong>
                <span>{topic.sentences.length} sentences</span>
                <p>{topic.keywords.join(" · ")}</p>
              </div>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
