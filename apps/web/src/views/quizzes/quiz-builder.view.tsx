"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState } from "react";

import {
  toAnswerRecord,
  type QuizGenerationFormState,
  type SavedQuiz,
  type SavedQuizSummary,
} from "@/models/quiz/quiz.model";
import {
  gradeGeneratedQuizLocally,
  questionsFromGeneratedQuiz,
  type QuizAttemptOutcome,
  type QuizAttemptSummary,
} from "@/models/quiz/quiz-attempt.model";
import type {
  DocumentStudySource,
  DocumentStudySourceOption,
} from "@/models/document/document.model";
import { InteractiveQuizView } from "@/views/quizzes/interactive-quiz.view";
import { formatAttemptDate } from "@/views/quizzes/quiz-display";

export type SubmitQuizAttempt = (
  quizId: number,
  answers: Record<string, string>,
  startedAt: string | null,
) => Promise<QuizAttemptOutcome>;

interface QuizBuilderViewProps {
  readonly source: DocumentStudySource | null;
  /** Ready uploads offered in the "Material" picker. */
  readonly availableSources: readonly DocumentStudySourceOption[];
  readonly sourceNotice?: string;
  readonly savedQuizzes: readonly SavedQuizSummary[];
  readonly selectedQuiz: SavedQuiz | null;
  readonly selectedQuizAttempts: readonly QuizAttemptSummary[];
  readonly submitAttemptAction: SubmitQuizAttempt;
  readonly action: (
    state: QuizGenerationFormState,
    formData: FormData,
  ) => Promise<QuizGenerationFormState>;
}

const defaultValues = {
  materialTitle: "",
  text: "",
  questionCount: "3",
  difficulty: "mixed",
  questionTypes: ["multiple_choice", "true_false"],
};

const typeLabels = {
  multiple_choice: "Multiple choice",
  true_false: "True / false",
  short_answer: "Short answer",
} as const;

function PastAttempts({ attempts }: { readonly attempts: readonly QuizAttemptSummary[] }) {
  if (attempts.length === 0) {
    return null;
  }

  return (
    <section className="saved-quiz-history" aria-labelledby="past-attempts-title">
      <div>
        <h2 id="past-attempts-title">Previous attempts</h2>
      </div>
      <ul>
        {attempts.map((attempt) => (
          <li key={attempt.id}>
            <div>
              <strong>{attempt.percentage}%</strong>
              <span>
                {attempt.score}/{attempt.maxScore} correct · {formatAttemptDate(attempt.submittedAt)}
              </span>
            </div>
            <Link href={`/quizzes/attempts/${attempt.id}`}>Review</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function QuizBuilderView({
  action,
  source,
  availableSources,
  sourceNotice,
  savedQuizzes,
  selectedQuiz,
  selectedQuizAttempts,
  submitAttemptAction,
}: QuizBuilderViewProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? {
    ...defaultValues,
    materialTitle: source?.title ?? "",
    text: source?.text ?? "",
  };
  const result = state.result;
  const savedQuizId = state.savedQuizId;
  const router = useRouter();

  // The server loads the chosen upload's sentences, so picking one reloads the page.
  function chooseDocument(selectedId: string) {
    router.push(selectedId ? `/quizzes?documentId=${selectedId}` : "/quizzes");
  }

  return (
    <div className="quiz-workspace">
      <form className="module-card quiz-builder-form" action={formAction} noValidate>
        <div className="module-card-heading">
          <span className="module-icon blue" aria-hidden="true">✦</span>
          <div>
            <h2>Quiz settings</h2>
          </div>
        </div>

        <p className="module-card-copy">
          {source
            ? `Questions come from “${source.title}”.`
            : "Choose a Ready document or paste your notes."}
        </p>

        {availableSources.length > 0 ? (
          <div className="form-field">
            <label htmlFor="quiz-document-source">Material</label>
            <select
              id="quiz-document-source"
              value={source?.id.toString() ?? ""}
              disabled={pending}
              onChange={(event) => chooseDocument(event.target.value)}
            >
              <option value="">Paste my own notes</option>
              {availableSources.map((document) => (
                <option key={document.id} value={document.id}>
                  {document.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {sourceNotice ? (
          <p className="form-alert" role="alert">{sourceNotice}</p>
        ) : null}

        {source ? (
          <div className="document-source-callout">
            <strong>{source.title}</strong>
            <span>{source.fileName} · {source.sentenceCount} extracted sentences</span>
          </div>
        ) : null}

        {source ? <input type="hidden" name="documentId" value={source.id} /> : null}

        {state.error ? (
          <p className="form-alert" role="alert">{state.error}</p>
        ) : null}

        <div className="form-field">
          <label htmlFor="material-title">Material title</label>
          <input
            id="material-title"
            name="materialTitle"
            defaultValue={values.materialTitle}
            maxLength={200}
            placeholder="e.g. Software Safety"
            required
          />
        </div>

        {source ? null : (
          <div className="form-field">
            <label htmlFor="quiz-text">Learning content</label>
            <textarea
              id="quiz-text"
              name="text"
              rows={10}
              defaultValue={values.text}
              maxLength={100_000}
              placeholder="Paste a few paragraphs from your notes..."
              required
            />
            <p className="field-hint">
              {availableSources.length > 0
                ? "Or choose one of your Ready documents above."
                : "Upload a document in My Documents to make quizzes from it."}
            </p>
          </div>
        )}

        <div className="quiz-settings-grid">
          <div className="form-field">
            <label htmlFor="question-count">Questions</label>
            <input
              id="question-count"
              name="questionCount"
              type="number"
              min="1"
              max="20"
              defaultValue={values.questionCount}
            />
          </div>
          <div className="form-field">
            <label htmlFor="difficulty">Difficulty</label>
            <select id="difficulty" name="difficulty" defaultValue={values.difficulty}>
              <option value="mixed">Mixed</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>

        <fieldset className="quiz-type-fieldset">
          <legend>Question types</legend>
          {Object.entries(typeLabels).map(([type, label]) => (
            <label key={type}>
              <input
                type="checkbox"
                name="questionTypes"
                value={type}
                defaultChecked={values.questionTypes.includes(type)}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>

        <button className="button button-dark" type="submit" disabled={pending}>
          {pending ? "Generating quiz..." : "Generate quiz"}
        </button>
        {pending ? (
          <p className="pending-note" role="status">
            This can take a minute. Please don&apos;t submit again.
          </p>
        ) : null}

        {state.notice ? (
          <p className="quiz-local-note" role="status">{state.notice}</p>
        ) : null}

        {state.savedQuizId ? (
          <p className="saved-result-note">
            Quiz saved. <Link href={`/quizzes?quizId=${state.savedQuizId}`}>Open your saved copy</Link>
          </p>
        ) : null}
      </form>

      <section className="quiz-preview" aria-live="polite" aria-label="Generated quiz">
        {result ? (
          <InteractiveQuizView
            key={`${savedQuizId ?? "local"}-${result.questions.map((question) => question.prompt).join("|")}`}
            kicker="Generated assessment"
            title={result.title}
            subtitle={`${result.questions.length} questions · ${result.difficulty} difficulty`}
            questions={questionsFromGeneratedQuiz(result)}
            recordsAttempts={savedQuizId !== undefined}
            footnote={`Generated with ${result.model}`}
            grade={async (answers, startedAt) =>
              savedQuizId !== undefined
                ? submitAttemptAction(savedQuizId, toAnswerRecord(answers), startedAt)
                : { ok: true, result: gradeGeneratedQuizLocally(result, answers) }
            }
          />
        ) : selectedQuiz ? (
          <>
            <InteractiveQuizView
              key={selectedQuiz.id}
              kicker="Saved assessment"
              title={selectedQuiz.title}
              subtitle={`${selectedQuiz.questionCount} questions · ${selectedQuiz.difficulty} difficulty`}
              questions={selectedQuiz.questions}
              recordsAttempts
              grade={(answers, startedAt) =>
                submitAttemptAction(selectedQuiz.id, toAnswerRecord(answers), startedAt)
              }
            />
            <PastAttempts attempts={selectedQuizAttempts} />
          </>
        ) : (
          <div className="result-empty">
            <span aria-hidden="true">?</span>
            <h2>Your generated quiz will appear here</h2>
            <p>
              Set up a new quiz, or practise a saved one below.
            </p>
          </div>
        )}

        {savedQuizzes.length > 0 ? (
          <section className="saved-quiz-history" aria-labelledby="saved-quizzes-title">
            <div>
              <h2 id="saved-quizzes-title">Saved quizzes</h2>
              <Link className="text-action" href="/quizzes/attempts">
                Attempt history <span aria-hidden="true">→</span>
              </Link>
            </div>
            <ul>
              {savedQuizzes.map((quiz) => (
                <li key={quiz.id} className={selectedQuiz?.id === quiz.id ? "selected" : ""}>
                  <div>
                    <strong>{quiz.title}</strong>
                    <span>{quiz.questionCount} questions · {quiz.difficulty}</span>
                  </div>
                  <Link href={`/quizzes?quizId=${quiz.id}`}>
                    {selectedQuiz?.id === quiz.id ? "Open" : "Take quiz"}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </section>
    </div>
  );
}
