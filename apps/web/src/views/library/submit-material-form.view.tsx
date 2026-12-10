"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";

import {
  libraryRules,
  parseLibrarySubmissionSource,
  validateLibraryFile,
  type LibrarySubmissionSource,
  type LibrarySubmitFormState,
  type LibrarySubmitFormValues,
  type LibrarySubmittableDocument,
} from "@/models/library/library.model";
import { documentStatusLabels, formatBytes } from "@/views/documents/document-display";
import { formText, withFailureState } from "@/views/shared/form-action";

interface SubmitMaterialFormProps {
  readonly documents: readonly LibrarySubmittableDocument[];
  readonly selectedId: number | null;
  readonly subjects: readonly string[];
  readonly action: (
    state: LibrarySubmitFormState,
    formData: FormData,
  ) => Promise<LibrarySubmitFormState>;
}

export function SubmitMaterialForm({
  documents,
  selectedId,
  subjects,
  action,
}: SubmitMaterialFormProps) {
  const [state, formAction, pending] = useActionState(
    withFailureState(action, (formData) => ({
      error: "The submission didn't go through. Check your connection and try again.",
      values: {
        source: formText(formData, "source"),
        documentId: formText(formData, "documentId"),
        title: formText(formData, "title"),
        description: formText(formData, "description"),
        subjectName: formText(formData, "subjectName"),
        moduleCode: formText(formData, "moduleCode"),
        tags: formText(formData, "tags"),
      },
    })),
    {},
  );
  const selected = documents.find((document) => document.id === selectedId) ?? null;
  const values: LibrarySubmitFormValues = state.values ?? {
    source: documents.length > 0 ? "document" : "upload",
    documentId: selected ? String(selected.id) : "",
    title: selected?.title ?? "",
    description: "",
    subjectName: "",
    moduleCode: "",
    tags: "",
  };
  const errors = state.fieldErrors ?? {};
  const titleRef = useRef<HTMLInputElement>(null);
  // The title most recently filled in for the student, so a title they
  // typed themselves is never overwritten when they switch documents.
  const autoTitle = useRef(values.title);
  const [source, setSource] = useState<LibrarySubmissionSource>(
    parseLibrarySubmissionSource(values.source),
  );
  const [file, setFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const fileCheck = source === "upload" && file ? validateLibraryFile(file) : null;
  const fileProblem = fileCheck && !fileCheck.ok ? fileCheck.error : null;
  const fileError = fileProblem ?? errors.file;

  // React clears the form after each submission, file input included, so the
  // file shown here is cleared too and the student picks it again.
  useEffect(() => {
    const form = formRef.current;
    const clear = () => setFile(null);

    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

  function suggestTitle(title: string) {
    const input = titleRef.current;

    if (input && (input.value.trim() === "" || input.value === autoTitle.current)) {
      input.value = title;
      autoTitle.current = title;
    }
  }

  function documentChanged(documentId: string) {
    const chosen = documents.find((document) => String(document.id) === documentId);

    if (chosen) suggestTitle(chosen.title);
  }

  function fileChanged(chosen: File | null) {
    setFile(chosen);

    if (chosen) suggestTitle(chosen.name.replace(/\.(pdf|docx)$/i, ""));
  }

  return (
    <form
      ref={formRef}
      className="module-card lib-submit-form"
      action={formAction}
      onSubmit={(event) => {
        if (fileProblem) {
          event.preventDefault();
          fileInput.current?.focus();
        }
      }}
      noValidate
    >
      <div className="module-card-heading">
        <span className="module-icon amber" aria-hidden="true">
          ▤
        </span>
        <div>
          <h2>Submit a document</h2>
        </div>
      </div>

      <p className="module-card-copy">
        Share one of your documents or upload a new file. An administrator reviews it before
        anyone else can see it.
      </p>

      {state.error ? (
        <p className="form-alert" role="alert">
          {state.error}
        </p>
      ) : null}

      <input type="hidden" name="source" value={source} />

      <div className="source-switch" role="tablist" aria-label="File to share">
        <button
          type="button"
          role="tab"
          aria-selected={source === "document"}
          className={source === "document" ? "active" : ""}
          disabled={documents.length === 0}
          onClick={() => setSource("document")}
        >
          From My Documents
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={source === "upload"}
          className={source === "upload" ? "active" : ""}
          onClick={() => setSource("upload")}
        >
          Upload a new file
        </button>
      </div>

      {source === "document" ? (
        <div className="form-field">
          <label htmlFor="library-document">Document</label>
          <select
            id="library-document"
            name="documentId"
            defaultValue={values.documentId}
            onChange={(event) => documentChanged(event.target.value)}
            aria-invalid={errors.documentId ? true : undefined}
          >
            <option value="">Choose one of your documents</option>
            {documents.map((document) => (
              <option key={document.id} value={document.id}>
                {document.title} — {formatBytes(document.sizeBytes)}
                {document.status === "ready" ? "" : ` (${documentStatusLabels[document.status]})`}
              </option>
            ))}
          </select>
          {errors.documentId ? (
            <p className="field-error">{errors.documentId}</p>
          ) : (
            <p className="field-hint">
              A copy is shared; your original in My Documents stays private.
            </p>
          )}
        </div>
      ) : (
        <div className="form-field upload-file-field">
          <label className="upload-picker" htmlFor="library-file">
            <span className="upload-picker-icon" aria-hidden="true">＋</span>
            <span>
              <strong>{file ? "Choose a different file" : "Choose a PDF or DOCX"}</strong>
              <small>Maximum 25 MB · stored only in the library</small>
            </span>
            <input
              ref={fileInput}
              id="library-file"
              name="file"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => fileChanged(event.target.files?.[0] ?? null)}
              aria-invalid={fileError ? true : undefined}
            />
          </label>
          {file ? (
            <div
              className={`selected-upload-file${fileProblem ? " invalid" : ""}`}
              role="status"
            >
              <span className="selected-upload-file-icon" aria-hidden="true">
                {file.name.toLowerCase().endsWith(".pdf") ? "PDF" : "DOC"}
              </span>
              <span className="selected-upload-file-details">
                <strong>{file.name}</strong>
                <small>
                  {formatBytes(file.size)}
                  {fileProblem ? "" : " · ready to submit"}
                </small>
              </span>
              <button
                className="text-action"
                type="button"
                onClick={() => {
                  if (fileInput.current) fileInput.current.value = "";
                  setFile(null);
                }}
                aria-label={`Remove ${file.name}`}
              >
                Remove
              </button>
            </div>
          ) : null}
          {fileError ? (
            <p className="field-error" role={fileProblem ? "alert" : undefined}>
              {fileError}
            </p>
          ) : null}
        </div>
      )}

      <div className="form-field">
        <label htmlFor="library-title">Title</label>
        <input
          id="library-title"
          ref={titleRef}
          name="title"
          defaultValue={values.title}
          maxLength={libraryRules.titleMax}
          aria-invalid={errors.title ? true : undefined}
          placeholder="e.g. Database Normalisation — Chapter 3 Notes"
        />
        {errors.title ? <p className="field-error">{errors.title}</p> : null}
      </div>

      <div className="form-field">
        <label htmlFor="library-description">Short description</label>
        <textarea
          id="library-description"
          name="description"
          rows={4}
          defaultValue={values.description}
          maxLength={libraryRules.descriptionMax}
          aria-invalid={errors.description ? true : undefined}
          placeholder="What does this material cover, and who is it useful for?"
        />
        {errors.description ? <p className="field-error">{errors.description}</p> : null}
      </div>

      <div className="profile-form-grid">
        <div className="form-field">
          <label htmlFor="library-subject-name">Subject / category</label>
          <input
            id="library-subject-name"
            name="subjectName"
            list="library-subject-options"
            defaultValue={values.subjectName}
            maxLength={libraryRules.subjectMax}
            aria-invalid={errors.subjectName ? true : undefined}
            placeholder="e.g. Database Systems"
            autoComplete="off"
          />
          <datalist id="library-subject-options">
            {subjects.map((subject) => (
              <option key={subject} value={subject} />
            ))}
          </datalist>
          {errors.subjectName ? <p className="field-error">{errors.subjectName}</p> : null}
        </div>

        <div className="form-field">
          <label htmlFor="library-module-code">Module code (optional)</label>
          <input
            id="library-module-code"
            name="moduleCode"
            defaultValue={values.moduleCode}
            maxLength={libraryRules.moduleCodeMax}
            aria-invalid={errors.moduleCode ? true : undefined}
            placeholder="e.g. BACS2063"
            autoComplete="off"
          />
          {errors.moduleCode ? <p className="field-error">{errors.moduleCode}</p> : null}
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="library-tags">Tags (optional)</label>
        <input
          id="library-tags"
          name="tags"
          defaultValue={values.tags}
          aria-invalid={errors.tags ? true : undefined}
          placeholder="Separate with commas, e.g. sql, normalisation, revision"
          autoComplete="off"
        />
        {errors.tags ? (
          <p className="field-error">{errors.tags}</p>
        ) : (
          <p className="field-hint">Up to {libraryRules.maxTags} tags help others find it.</p>
        )}
      </div>

      <div className="lib-submit-actions">
        <Link className="button button-outline" href="/library" aria-disabled={pending}>
          Cancel
        </Link>
        <button className="button button-dark" type="submit" disabled={pending}>
          {pending ? "Submitting..." : "Submit for review"}
        </button>
      </div>
    </form>
  );
}