import {
  formatRate,
  formatSeconds,
  type AnalysisQuality,
} from "@/models/analysis/content-analysis.model";

interface AnalysisQualityViewProps {
  readonly quality: AnalysisQuality;
}

/**
 * Evaluation figures for one analysis, shown inside "Analysis details". Each
 * figure has a one-line explanation so it can be read without the report.
 */
export function AnalysisQualityView({ quality }: AnalysisQualityViewProps) {
  const rows: { label: string; value: string; hint: string }[] = [
    {
      label: "Grounding rate",
      value: formatRate(quality.grounding_rate),
      hint: "Study-guide points kept because they cite real sentences from your material.",
    },
    {
      label: "Citation validity",
      value: formatRate(quality.citation_validity),
      hint: "Sentence numbers cited by Gemini that exist in the material.",
    },
    {
      label: "Topic coverage",
      value: formatRate(quality.topic_coverage),
      hint: "Topics found by the NLP models that the study guide explains.",
    },
    {
      label: "Key sentence coverage",
      value: formatRate(quality.key_sentence_coverage),
      hint: "Important sentences that the study guide cites.",
    },
    {
      label: "Topic separation",
      value: quality.topic_silhouette === null ? "—" : quality.topic_silhouette.toFixed(2),
      hint: "Silhouette score from -1 to 1. Higher means clearer, more distinct topics.",
    },
    {
      label: "Keyword agreement",
      value: `${formatRate(quality.keyword_agreement)} exact · ${formatRate(quality.keyword_token_agreement)} shared words`,
      hint: "How far the semantic (KeyBERT) keywords agree with the TF-IDF baseline.",
    },
    {
      label: "Time",
      value: `${formatSeconds(quality.nlp_ms)} NLP · ${formatSeconds(quality.study_guide_ms)} study guide`,
      hint: "Local NLP models versus the Gemini study guide.",
    },
  ];

  return (
    <article className="result-card analysis-quality">
      <h3>Analysis quality</h3>
      <dl>
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>
              <strong>{row.value}</strong>
              <span>{row.hint}</span>
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
