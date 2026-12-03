import type { DocumentRepository } from "@/interfaces/repositories/document.repository";
import type { LearningResultsRepository } from "@/interfaces/repositories/learning-results.repository";
import type { AiService } from "@/interfaces/services/ai-service.interface";
import {
  parseBoundedInteger,
  prepareLearningText,
  sectionQuizSentences,
  selectRepresentativeSentences,
  trimmedMaterialNotice,
} from "@/models/analysis/content-analysis.model";
import {
  isQuizDifficulty,
  validQuestionTypes,
  type QuizGenerationFormState,
  type QuizGenerationFormValues,
} from "@/models/quiz/quiz.model";

/** "Quiz me on this section": short and mixed so it fits a quick check. */
const sectionQuizSettings = {
  question_count: 5,
  difficulty: "mixed",
  question_types: ["multiple_choice", "true_false", "short_answer"],
} as const;

export type SectionQuizResult =
  | { readonly ok: true; readonly quizId: number }
  | { readonly ok: false; readonly error: string };

export class QuizController {
  constructor(
    private readonly aiService: AiService,
    private readonly documents: DocumentRepository,
    private readonly results: LearningResultsRepository,
  ) {}

  async generate(
    values: QuizGenerationFormValues,
    documentId: number | null = null,
  ): Promise<QuizGenerationFormState> {
    const materialTitle = values.materialTitle.trim();
    const questionTypes = validQuestionTypes(values.questionTypes);

    if (!materialTitle) {
      return { error: "Enter a title for the learning material.", values };
    }

    if (materialTitle.length > 200) {
      return { error: "Keep the material title under 200 characters.", values };
    }

    if (questionTypes.length === 0) {
      return { error: "Select at least one question type.", values };
    }

    const settings = {
      material_title: materialTitle,
      question_count: parseBoundedInteger(values.questionCount, 3, 1, 20),
      difficulty: isQuizDifficulty(values.difficulty) ? values.difficulty : "mixed",
      question_types: questionTypes,
    } as const;

    try {
      if (documentId !== null) {
        // The document lookup runs with the student's session and therefore
        // prevents a forged form field from saving a quiz for somebody else.
        const document = await this.documents.findById(documentId);

        if (!document || document.status !== "ready") {
          return {
            error: "Choose a Ready document before saving a quiz.",
            values,
          };
        }

        // Use the stored, preprocessed sentences rather than text posted by
        // the browser, so long uploads work without manual trimming.
        const content = await this.documents.findContent(documentId);

        if (!content || content.sentences.length === 0) {
          return { error: "No readable text was found in this document.", values };
        }

        const selection = selectRepresentativeSentences(content.sentences);
        let analysis = await this.results.findLatestReadyAnalysis(documentId);

        // A quiz can start directly from an upload. In that case, save the
        // analysis first so the quiz has an auditable document-analysis link.
        if (!analysis) {
          const savedAnalysis = await this.aiService.analyseAndSaveDocument(documentId, {
            sentences: selection.sentences,
          });

          analysis = {
            id: savedAnalysis.analysis_id,
            documentId,
            result: savedAnalysis,
            completedAt: "",
          };
        }

        const result = await this.aiService.generateAndSaveQuiz(
          documentId,
          analysis.id,
          { ...settings, sentences: selection.sentences },
        );

        return {
          result,
          values,
          savedQuizId: result.quiz_id,
          notice: trimmedMaterialNotice(selection),
        };
      }

      const prepared = prepareLearningText(values.text);

      if (!prepared.ok) {
        return { error: prepared.error, values };
      }

      const selection = selectRepresentativeSentences(prepared.sentences);
      const result = await this.aiService.generateQuiz({
        ...settings,
        sentences: selection.sentences,
      });

      return { result, values, notice: trimmedMaterialNotice(selection) };
    } catch (error) {
      return {
        error:
          error instanceof Error
            ? error.message
            : "The quiz could not be generated.",
        values,
      };
    }
  }

  /**
   * Generates and saves a 5-question quiz from one study-guide section of the
   * document's latest analysis. The quiz is linked to that analysis, so its
   * results count towards the section's progress.
   */
  async generateForSection(documentId: number, sectionIndex: number): Promise<SectionQuizResult> {
    try {
      const analysis = await this.results.findLatestReadyAnalysis(documentId);
      const section = analysis?.result.study_guide?.sections[sectionIndex];

      if (!analysis || !section) {
        return { ok: false, error: "This study-guide section could not be found. Analyse the document again." };
      }

      const sentences = sectionQuizSentences(analysis.result, sectionIndex);

      if (sentences.length < 3) {
        return { ok: false, error: "This section is too short for a quiz. Try a quiz on the whole document." };
      }

      const quiz = await this.aiService.generateAndSaveQuiz(documentId, analysis.id, {
        ...sectionQuizSettings,
        question_types: [...sectionQuizSettings.question_types],
        material_title: `Section: ${section.title}`.slice(0, 200),
        sentences,
      });

      return { ok: true, quizId: quiz.quiz_id };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "The section quiz could not be generated.",
      };
    }
  }
}
