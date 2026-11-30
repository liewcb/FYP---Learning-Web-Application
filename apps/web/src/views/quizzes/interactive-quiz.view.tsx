"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import type {
  QuizAttemptOutcome,
  QuizAttemptQuestion,
  QuizAttemptResult,
} from "@/models/quiz/quiz-attempt.model";
import type { QuizAnswers } from "@/models/quiz/quiz.model";
import {
  incompleteQuizMessage,
  quizSavedNotice,
  recommendationNotice,
} from "@/models/quiz/study-recommendation.model";
import {
  QuizReviewList,
  QuizScoreSummary,
  questionTypeLabels,
} from "@/views/quizzes/quiz-review.view";
import { StudyRecommendationView } from "@/views/quizzes/study-recommendation.view";

interface InteractiveQuizViewProps {
  readonly kicker: string;
  readonly title: string;
  readonly subtitle: string;
  readonly questions: readonly QuizAttemptQuestion[];
  /** Grades the answers, either locally or through a stored attempt. */
  readonly grade: (answers: QuizAnswers, startedAt: string) => Promise<QuizAttemptOutcome>;
  /** True when attempts are stored in the student's history. */
  readonly recordsAttempts: boolean;
  readonly footnote?: string;
}

function now(): string {
  return new Date().toISOString();
}

export function InteractiveQuizView({
  kicker,
  title,
  subtitle,
  questions,
  grade,
  recordsAttempts,
  footnote,
}: InteractiveQuizViewProps) {
  const [answers, setAnswers] = useState<QuizAnswers>({});
  const [startedAt, setStartedAt] = useState(now);
  const [result, setResult] = useState<QuizAttemptResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  /** Set after an incomplete submit, to mark the unanswered questions (A1). */
  const [showMissing, setShowMissing] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const answeredCount = questions.filter(
    (question) => (answers[question.position] ?? "").trim().length > 0,
  ).length;
  const allAnswered = answeredCount === questions.length;

  function answerQuestion(position: number, answer: string) {
    if (result || pending) {
      return;
    }

    setAnswers((current) => ({ ...current, [position]: answer }));
  }

  async function submitQuiz(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending) {
      return;
    }

    if (!allAnswered) {
      // Alternative flow A1: tell the student and take them to the first gap.
      setShowMissing(true);
      setError(incompleteQuizMessage);
      const first = questions.find(
        (question) => !(answers[question.position] ?? "").trim(),
      );
      document
        .getElementById(`question-${first?.position}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setPending(true);
    setError(null);
    setShowMissing(false);

    try {
      const outcome = await grade(answers, startedAt);

      if (outcome.ok) {
        setResult(outcome.result);
        requestAnimationFrame(() =>
          topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        );
      } else {
        setError(outcome.error);
      }
    } catch {
      setError("Your answers could not be submitted. Please try again.");
    } finally {
      setPending(false);
    }
  }

  function retryQuiz() {
    setAnswers({});
    setResult(null);
    setError(null);
    setShowMissing(false);
    setStartedAt(now());
    requestAnimationFrame(() =>
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  return (
    <>
      <div className="result-heading" ref={topRef}>
        <div>
          <p className="section-kicker">{kicker}</p>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <span className={`status-chip ${result ? "completed" : "ready"}`}>
          {result ? "Completed" : "In progress"}
        </span>
      </div>

      {result ? (
        <>
          <QuizScoreSummary score={result.score} />
          {result.attemptId ? (
            <p className="saved-result-note" role="status">
              <strong>{quizSavedNotice}</strong> {recommendationNotice}{" "}
              <Link href={`/quizzes/attempts/${result.attemptId}`}>Open this review</Link>
              {" · "}
              <Link href="/quizzes/attempts">See all attempts</Link>
            </p>
          ) : !recordsAttempts ? (
            <p className="quiz-local-note">
              Quizzes from pasted text are not saved.
            </p>
          ) : null}
          {result.recommendation ? (
            <StudyRecommendationView recommendation={result.recommendation} />
          ) : null}
          <QuizReviewList items={result.items} />
          <div className="quiz-submit-bar">
            <p>Score: {result.score.correct} out of {result.score.total}</p>
            <button className="button button-outline" type="button" onClick={retryQuiz}>
              Try again
            </button>
          </div>
        </>
      ) : (
        <form className="interactive-quiz" onSubmit={submitQuiz}>
          <ol className="generated-question-list">
            {questions.map((question) => {
              const selectedAnswer = answers[question.position] ?? "";
              const missing = showMissing && !selectedAnswer.trim();

              return (
                <li
                  className={`generated-question${missing ? " is-missing" : ""}`}
                  id={`question-${question.position}`}
                  key={question.position}
                >
                  <div className="question-heading">
                    <span>Question {question.position}</span>
                    <small>{questionTypeLabels[question.questionType]}</small>
                  </div>
                  <h3>{question.prompt}</h3>

                  {question.options.length > 0 ? (
                    <fieldset className="quiz-answer-options" disabled={pending}>
                      <legend className="visually-hidden">
                        Select an answer for question {question.position}
                      </legend>
                      {question.options.map((option, index) => (
                        <label
                          className={`quiz-answer-option${
                            selectedAnswer === option ? " is-selected" : ""
                          }`}
                          key={option}
                        >
                          <input
                            type="radio"
                            name={`question-${question.position}`}
                            value={option}
                            checked={selectedAnswer === option}
                            onChange={() => answerQuestion(question.position, option)}
                          />
                          <span className="option-letter" aria-hidden="true">
                            {String.fromCharCode(65 + index)}
                          </span>
                          <span>{option}</span>
                        </label>
                      ))}
                    </fieldset>
                  ) : (
                    <div className="form-field quiz-short-answer">
                      <label htmlFor={`answer-${question.position}`}>Your answer</label>
                      <input
                        id={`answer-${question.position}`}
                        type="text"
                        value={selectedAnswer}
                        disabled={pending}
                        maxLength={1000}
                        placeholder="Type a short answer"
                        onChange={(event) =>
                          answerQuestion(question.position, event.target.value)
                        }
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {error && !(error === incompleteQuizMessage && allAnswered) ? (
            <p className="form-alert" role="alert">{error}</p>
          ) : null}

          <div className="quiz-submit-bar">
            <p aria-live="polite">
              {answeredCount} of {questions.length} answered
              {recordsAttempts ? " · your score will be saved" : ""}
            </p>
            <button
              className="button button-dark"
              type="submit"
              disabled={pending}
            >
              {pending ? "Checking..." : "Submit answers"}
            </button>
          </div>
        </form>
      )}

      {footnote ? <p className="model-note">{footnote}</p> : null}
    </>
  );
}
