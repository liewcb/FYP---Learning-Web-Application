import type {
  ContentAnalysisRequest,
  ContentAnalysisResult,
  PersistedContentAnalysisResult,
} from "@/models/analysis/content-analysis.model";
import type { DocumentProcessingResult } from "@/models/document/document.model";
import type {
  GeneratedQuiz,
  PersistedGeneratedQuiz,
  QuizGenerationRequest,
} from "@/models/quiz/quiz.model";

export interface AiServiceStatus {
  readonly status: "ok";
}

export interface AiService {
  checkHealth(): Promise<AiServiceStatus>;
  processDocument(documentId: number): Promise<DocumentProcessingResult>;
  analyseContent(request: ContentAnalysisRequest): Promise<ContentAnalysisResult>;
  analyseAndSaveDocument(
    documentId: number,
    request: ContentAnalysisRequest,
  ): Promise<PersistedContentAnalysisResult>;
  generateQuiz(request: QuizGenerationRequest): Promise<GeneratedQuiz>;
  generateAndSaveQuiz(
    documentId: number,
    analysisId: number,
    request: QuizGenerationRequest,
  ): Promise<PersistedGeneratedQuiz>;
}
