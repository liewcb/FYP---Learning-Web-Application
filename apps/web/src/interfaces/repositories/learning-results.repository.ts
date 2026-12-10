import type { SavedContentAnalysis } from "@/models/analysis/content-analysis.model";
import type { SavedQuiz, SavedQuizSummary } from "@/models/quiz/quiz.model";

export interface LearningResultsRepository {
  findLatestReadyAnalysis(documentId: number): Promise<SavedContentAnalysis | null>;
  listSavedQuizzes(limit: number, documentId?: number): Promise<SavedQuizSummary[]>;
  findSavedQuiz(quizId: number): Promise<SavedQuiz | null>;
}
