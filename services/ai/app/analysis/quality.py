"""Evaluation figures for one content analysis.

These numbers support the project evaluation: how well the topics separate,
how much the semantic (KeyBERT) and baseline (TF-IDF) keywords agree, and how
well the Gemini study guide is grounded in and covers the analysed material.
"""

from __future__ import annotations

import re

from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

from .schemas import AnalysisQuality, ContentAnalysisResponse

_WORD = re.compile(r"[a-z0-9]+")


def _tokens(term: str) -> set[str]:
    return {
        word
        for word in _WORD.findall(term.lower())
        if len(word) >= 3 and word not in ENGLISH_STOP_WORDS
    }


def _ratio(part: int, whole: int) -> float | None:
    return round(part / whole, 4) if whole > 0 else None


def keyword_agreement(result: ContentAnalysisResponse) -> tuple[float, float]:
    """Exact-term Jaccard overlap, and the share of semantic keywords that
    share at least one content word with a baseline keyword."""

    semantic = [keyword.term.lower().strip() for keyword in result.semantic_keywords]
    baseline = [keyword.term.lower().strip() for keyword in result.baseline_keywords]
    union = set(semantic) | set(baseline)
    exact = len(set(semantic) & set(baseline)) / len(union) if union else 0.0
    baseline_tokens = set().union(*(_tokens(term) for term in baseline)) if baseline else set()
    shared = sum(1 for term in semantic if _tokens(term) & baseline_tokens)
    token = shared / len(semantic) if semantic else 0.0

    return round(exact, 4), round(token, 4)


def measure_quality(
    result: ContentAnalysisResponse,
    *,
    nlp_ms: int,
    study_guide_ms: int | None,
) -> AnalysisQuality:
    exact, token = keyword_agreement(result)
    guide = result.study_guide
    stats = guide.grounding if guide else None
    topic_coverage = None
    key_sentence_coverage = None

    if guide:
        covered_topics = {
            index
            for section in guide.sections
            for index in section.topic_indexes
            if 0 <= index < len(result.topics)
        }
        topic_coverage = _ratio(len(covered_topics), len(result.topics))
        cited = {
            source.index
            for section in guide.sections
            for point in section.key_points
            for source in point.sources
        } | {source.index for entry in guide.glossary for source in entry.sources}
        important = {sentence.original_index for sentence in result.important_sentences}
        key_sentence_coverage = _ratio(len(important & cited), len(important))

    return AnalysisQuality(
        grounding_rate=_ratio(stats.points_kept, stats.points_returned) if stats else None,
        citation_validity=(
            _ratio(stats.citations_valid, stats.citations_returned) if stats else None
        ),
        topic_coverage=topic_coverage,
        key_sentence_coverage=key_sentence_coverage,
        topic_silhouette=result.selection.topic_silhouette if result.selection else None,
        keyword_agreement=exact,
        keyword_token_agreement=token,
        nlp_ms=nlp_ms,
        study_guide_ms=study_guide_ms,
    )
