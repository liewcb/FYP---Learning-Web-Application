import type { QuizAttemptRepository } from "@/interfaces/repositories/quiz-attempt.repository";
import {
  scoreFromItems,
  summarisePerformance,
  validateAttemptAnswers,
  type QuizAttemptOutcome,
  type QuizAttemptReview,
  type QuizAttemptSummary,
  type QuizPerformanceSummary,
  type QuizReviewItem,
} from "@/models/quiz/quiz-attempt.model";
import type { SectionProgress } from "@/models/analysis/content-analysis.model";
import {
  buildStudyRecommendation,
  masteryLevel,
  type StudyRecommendation,
} from "@/models/quiz/study-recommendation.model";

/** Recent attempts combined for study-guide section progress. */
const progressAttemptLimit = 5;

export interface QuizAttemptHistory {
  readonly attempts: readonly QuizAttemptSummary[];
  readonly performance: QuizPerformanceSummary;
}

/** Submits, lists and reviews a student's graded quiz attempts. */
export class QuizAttemptController {
  constructor(private readonly attempts: QuizAttemptRepository) {}

  async submit(
    quizId: number,
    answers: unknown,
    startedAt: string | null,
  ): Promise<QuizAttemptOutcome> {
    if (!Number.isSafeInteger(quizId) || quizId <= 0) {
      return { ok: false, error: "This quiz could not be found." };
    }

    const validation = validateAttemptAnswers(answers);

    if (!validation.ok) {
      return validation;
    }

    const start = startedAt && !Number.isNaN(Date.parse(startedAt)) ? startedAt : null;

    try {
      const attemptId = await this.attempts.submit(quizId, validation.answers, start);
      const review = await this.review(attemptId);

      if (!review) {
        return { ok: false, error: "Your attempt was saved, but its review could not be loaded." };
      }

      return {
        ok: true,
        result: {
          attemptId,
          items: review.items,
          score: scoreFromItems(review.items),
          recommendation: review.recommendation,
        },
      };
    } catch (error) {
      console.error("Quiz attempt submission failed.", error);

      return {
        ok: false,
        error: "Your answers could not be submitted. Check your connection and try again.",
      };
    }
  }

  async history(limit = 100): Promise<QuizAttemptHistory> {
    const attempts = await this.attempts.listAttempts({ limit });

    return { attempts, performance: summarisePerformance(attempts) };
  }

  forQuiz(quizId: number, limit = 10): Promise<QuizAttemptSummary[]> {
    return this.attempts.listAttempts({ limit, quizId });
  }

  /**
   * Section progress for a study guide: questions from the student's recent
   * attempts at quizzes made from this analysis, grouped by the section that
   * explains each question's topic. Sections without questions are left out.
   */
  async sectionProgress(analysisId: number): Promise<SectionProgress[]> {
    try {
      const attemptIds = await this.attempts.listGradedAttemptIdsForAnalysis(
        analysisId,
        progressAttemptLimit,
      );
      const reviews = await Promise.all(attemptIds.map((id) => this.review(id)));
      const totals = new Map<number, { correct: number; total: number }>();

      for (const topic of reviews.flatMap((review) => review?.recommendation?.topicResults ?? [])) {
        if (topic.sectionIndex === null) continue;

        const current = totals.get(topic.sectionIndex) ?? { correct: 0, total: 0 };
        totals.set(topic.sectionIndex, {
          correct: current.correct + topic.correct,
          total: current.total + topic.total,
        });
      }

      return [...totals.entries()].map(([sectionIndex, { correct, total }]) => ({
        sectionIndex,
        level: masteryLevel(Math.round((correct / total) * 100)),
        correct,
        total,
      }));
    } catch (error) {
      console.error("Section progress could not be loaded.", error);
      return [];
    }
  }

  async review(attemptId: number): Promise<QuizAttemptReview | null> {
    const review = await this.attempts.findReview(attemptId);

    if (!review) {
      return null;
    }

    return {
      ...review,
      recommendation: await this.recommend(review.attempt.quizId, attemptId, review.items),
    };
  }

  /**
   * Builds the study recommendation for an attempt. A failure here never
   * hides the graded result: the student just gets score-based advice.
   */
  private async recommend(
    quizId: number,
    attemptId: number,
    items: readonly QuizReviewItem[],
  ): Promise<StudyRecommendation> {
    const percentage = scoreFromItems(items).percentage;

    try {
      const { context, sources } = await this.attempts.findRecommendationInputs(quizId, attemptId);

      return buildStudyRecommendation(
        items.map((item) => ({
          position: item.position,
          isCorrect: item.isCorrect,
          sourceSentences: sources.get(item.position)?.sentences ?? [],
          sourceSentenceIndexes: sources.get(item.position)?.indexes ?? [],
        })),
        percentage,
        context,
      );
    } catch (error) {
      console.error("Study recommendation failed; using score-based advice.", error);

      return buildStudyRecommendation(
        items.map((item) => ({
          position: item.position,
          isCorrect: item.isCorrect,
          sourceSentences: [],
          sourceSentenceIndexes: [],
        })),
        percentage,
        null,
      );
    }
  }
}
