import type {
  QuizAttemptReview,
  QuizAttemptSummary,
} from "@/models/quiz/quiz-attempt.model";
import type { RecommendationContext } from "@/models/quiz/study-recommendation.model";

export interface QuestionSources {
  readonly sentences: readonly string[];
  readonly indexes: readonly number[];
}

export interface QuizAttemptRepository {
  submit(
    quizId: number,
    answers: Readonly<Record<string, string>>,
    startedAt: string | null,
  ): Promise<number>;
  listAttempts(options: { limit: number; quizId?: number }): Promise<QuizAttemptSummary[]>;
  findReview(attemptId: number): Promise<QuizAttemptReview | null>;
  listGradedAttemptIdsForAnalysis(analysisId: number, limit: number): Promise<number[]>;
  findRecommendationInputs(
    quizId: number,
    attemptId: number,
  ): Promise<{
    readonly context: RecommendationContext | null;
    readonly sources: ReadonlyMap<number, QuestionSources>;
  }>;
}
