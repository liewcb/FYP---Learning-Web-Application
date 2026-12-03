"""Validated API contracts for content analysis."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator


Sentence = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=3, max_length=2_000),
]


class ContentAnalysisRequest(BaseModel):
    """Clean sentences produced by the text-preprocessing module."""

    # FastAPI converts these Pydantic fields into the request form and schema
    # displayed by Swagger at /docs.
    sentences: list[Sentence] = Field(
        min_length=1,
        max_length=500,
        description="Clean, ordered sentences from one learning material.",
    )
    # All three limits are optional. When omitted, the analyser sizes each
    # output from the material itself (see AnalysisSelection in the response).
    # Sending a value keeps the original fixed-size behaviour.
    top_keywords: int | None = Field(
        default=None,
        ge=1,
        le=30,
        description=(
            "Optional fixed keyword count. Omit it to keep keywords until their "
            "scores drop off (between 5 and 20)."
        ),
    )
    top_sentences: int | None = Field(
        default=None,
        ge=1,
        le=20,
        description=(
            "Optional fixed number of important sentences. Omit it to keep adding "
            "sentences while they still add new, relevant content (between 3 and 12)."
        ),
    )
    max_topics: int | None = Field(
        default=None,
        ge=1,
        le=10,
        description=(
            "Optional upper bound on topics. Omit it to let the silhouette score "
            "choose the clearest number of topics (up to 10)."
        ),
    )

    include_study_guide: bool = Field(
        default=True,
        description=(
            "Ask Gemini to write readable study notes from the analysis. Skipped "
            "automatically when no Gemini key is configured."
        ),
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "sentences": [
                    "Software safety requirements address system hazards.",
                    "Hazard analysis identifies causes and mitigation strategies.",
                    "Software reliability measures operation without failure.",
                ],
            }
        }
    )

    @field_validator("sentences")
    @classmethod
    def reject_oversized_document(cls, sentences: list[str]) -> list[str]:
        if sum(len(sentence) for sentence in sentences) > 100_000:
            raise ValueError("The combined sentence text must not exceed 100,000 characters.")
        return sentences


class KeywordScore(BaseModel):
    term: str
    score: float
    method: Literal["tfidf", "keybert"]


class ImportantSentence(BaseModel):
    text: str
    score: float
    original_index: int


class TopicResult(BaseModel):
    label: str
    keywords: list[str]
    sentence_indexes: list[int]
    sentences: list[str]


class ConceptResult(BaseModel):
    term: str
    kind: str


class AnalysisModelInfo(BaseModel):
    embedding_model: str
    keyword_method: str
    topic_method: str
    concept_method: str
    trained_for_this_project: bool = False
    study_guide_model: str | None = Field(
        default=None,
        description="Gemini model that wrote the study guide, when one was written.",
    )


class AnalysisSelection(BaseModel):
    """How many results were returned and why, for display and reporting."""

    automatic: bool = Field(
        description="True when the request left every limit to the analyser."
    )
    keyword_count: int
    important_sentence_count: int
    topic_count: int
    topic_silhouette: float | None = Field(
        default=None,
        description=(
            "Silhouette score (-1 to 1) of the chosen topic grouping. Higher means "
            "sentences sit more clearly in their own topic. None for one topic."
        ),
    )
    notes: list[str] = Field(
        default_factory=list,
        description="Plain-language reasons for each chosen count.",
    )


class StudyGuideSource(BaseModel):
    """A sentence from the material that a study-guide item is based on."""

    index: int = Field(ge=0, description="Zero-based index in the analysed sentences.")
    text: str


class StudyGuidePoint(BaseModel):
    text: str
    sources: list[StudyGuideSource] = Field(min_length=1)


class StudyGuideCheck(BaseModel):
    """A short self-check question so students can test their understanding."""

    question: str
    answer: str


class StudyGuideSection(BaseModel):
    title: str
    summary: str
    key_points: list[StudyGuidePoint] = Field(min_length=1)
    key_terms: list[str] = Field(default_factory=list)
    self_check: list[StudyGuideCheck] = Field(default_factory=list)
    topic_indexes: list[int] = Field(
        default_factory=list,
        description="Indexes of the NLP topics this section explains.",
    )


class GlossaryEntry(BaseModel):
    term: str
    definition: str
    sources: list[StudyGuideSource] = Field(min_length=1)


class ConceptRelation(BaseModel):
    """One labelled link in the concept map: source --relation--> target."""

    source: str
    relation: str
    target: str
    sources: list[StudyGuideSource] = Field(min_length=1)


class GroundingStats(BaseModel):
    """How much of Gemini's answer survived the citation checks."""

    sections_returned: int = 0
    sections_kept: int = 0
    points_returned: int = 0
    points_kept: int = 0
    citations_returned: int = 0
    citations_valid: int = 0
    glossary_returned: int = 0
    glossary_kept: int = 0
    relations_returned: int = 0
    relations_kept: int = 0


class StudyGuide(BaseModel):
    """Readable study notes written by Gemini from the NLP analysis.

    Every key point and glossary entry cites the sentences it came from; the
    service drops anything whose citations do not exist in the material.
    """

    overview: str
    sections: list[StudyGuideSection] = Field(min_length=1)
    glossary: list[GlossaryEntry] = Field(default_factory=list)
    relations: list[ConceptRelation] = Field(
        default_factory=list,
        description="Concept map: grounded relationships between key concepts.",
    )
    grounding: GroundingStats | None = Field(
        default=None,
        description="Counts of returned versus kept content, for evaluation.",
    )


class AnalysisQuality(BaseModel):
    """Evaluation figures recorded with every analysis.

    Rates are between 0 and 1. Fields about the study guide are None when no
    guide was written.
    """

    grounding_rate: float | None = Field(
        default=None, description="Share of Gemini key points kept after citation checks."
    )
    citation_validity: float | None = Field(
        default=None, description="Share of Gemini's cited sentence numbers that exist."
    )
    topic_coverage: float | None = Field(
        default=None, description="Share of NLP topics explained by a study-guide section."
    )
    key_sentence_coverage: float | None = Field(
        default=None, description="Share of important sentences cited by the study guide."
    )
    topic_silhouette: float | None = Field(
        default=None, description="Separation of the chosen topic grouping (-1 to 1)."
    )
    keyword_agreement: float = Field(
        description="Jaccard overlap of KeyBERT and TF-IDF keyword lists (exact terms)."
    )
    keyword_token_agreement: float = Field(
        description="Share of KeyBERT keywords sharing a word with a TF-IDF keyword."
    )
    nlp_ms: int = Field(description="Time spent by the local NLP pipeline.")
    study_guide_ms: int | None = Field(
        default=None, description="Time spent writing the Gemini study guide."
    )


class ContentAnalysisResponse(BaseModel):
    sentence_count: int
    baseline_keywords: list[KeywordScore]
    semantic_keywords: list[KeywordScore]
    important_sentences: list[ImportantSentence]
    topics: list[TopicResult]
    concepts: list[ConceptResult]
    model: AnalysisModelInfo
    selection: AnalysisSelection | None = None
    quality: AnalysisQuality | None = None
    study_guide: StudyGuide | None = Field(
        default=None,
        description=(
            "Readable study notes. None when Gemini is not configured or failed; "
            "the NLP results are still returned."
        ),
    )


class PersistedContentAnalysisRequest(ContentAnalysisRequest):
    """Content-analysis input associated with an existing document row."""

    document_id: int = Field(gt=0)


class PersistedContentAnalysisResponse(ContentAnalysisResponse):
    """Analysis result plus the identifier written to Supabase."""

    analysis_id: int = Field(gt=0)
