export const quizDifficulties = ["easy", "medium", "hard", "mixed"] as const;
export const quizQuestionTypes = [
  "multiple_choice",
  "true_false",
  "short_answer",
] as const;

export type QuizDifficulty = (typeof quizDifficulties)[number];
export type QuizQuestionType = (typeof quizQuestionTypes)[number];

export interface QuizGenerationRequest {
  readonly material_title: string;
  readonly sentences: readonly string[];
  readonly question_count: number;
  readonly difficulty: QuizDifficulty;
  readonly question_types: readonly QuizQuestionType[];
}

export interface GeneratedQuizQuestion {
  readonly question_type: QuizQuestionType;
  readonly prompt: string;
  readonly options: readonly string[];
  readonly correct_answer: string;
  readonly explanation: string;
  readonly source_sentence_indexes: readonly number[];
  readonly position: number;
}

export interface GeneratedQuiz {
  readonly title: string;
  readonly difficulty: QuizDifficulty;
  readonly model: string;
  readonly questions: readonly GeneratedQuizQuestion[];
}

export interface PersistedGeneratedQuiz extends GeneratedQuiz {
  readonly quiz_id: number;
}

export interface SavedQuizSummary {
  readonly id: number;
  readonly documentId: number;
  readonly title: string;
  readonly difficulty: QuizDifficulty;
  readonly questionCount: number;
  readonly createdAt: string;
}

export interface SavedQuizQuestion {
  readonly id: number;
  readonly position: number;
  readonly questionType: QuizQuestionType;
  readonly prompt: string;
  readonly options: readonly string[];
}

export interface SavedQuiz extends SavedQuizSummary {
  readonly questions: readonly SavedQuizQuestion[];
}

export interface QuizGenerationFormValues {
  readonly materialTitle: string;
  readonly text: string;
  readonly questionCount: string;
  readonly difficulty: string;
  readonly questionTypes: readonly string[];
}

export interface QuizGenerationFormState {
  readonly error?: string;
  readonly result?: GeneratedQuiz;
  readonly values?: QuizGenerationFormValues;
  readonly savedQuizId?: number;
  readonly notice?: string;
}

export type QuizAnswers = Readonly<Record<number, string>>;

export function toAnswerRecord(answers: QuizAnswers): Record<string, string> {
  return Object.fromEntries(Object.entries(answers).map(([position, answer]) => [position, answer]));
}

export interface QuizScore {
  readonly correct: number;
  readonly total: number;
  readonly percentage: number;
}

export function normaliseAnswer(value: string): string {
  return value
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isCorrectQuizAnswer(
  question: GeneratedQuizQuestion,
  answer: string | undefined,
): boolean {
  const given = normaliseAnswer(answer ?? "");

  return given !== "" && given === normaliseAnswer(question.correct_answer);
}

export function isQuizDifficulty(value: string): value is QuizDifficulty {
  return quizDifficulties.includes(value as QuizDifficulty);
}

export function validQuestionTypes(
  values: readonly string[],
): QuizQuestionType[] {
  return quizQuestionTypes.filter((type) => values.includes(type));
}
