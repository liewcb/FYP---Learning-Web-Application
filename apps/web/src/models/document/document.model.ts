export const documentStatuses = [
  "uploaded",
  "processing",
  "ready",
  "failed",
] as const;

export type DocumentStatus = (typeof documentStatuses)[number];

export const documentUploadRules = {
  maxBytes: 25 * 1024 * 1024,
  maxTitleLength: 200,
  allowedMimeTypes: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
} as const;

export const documentProcessingRules = {
  staleAfterMs: 10 * 60 * 1000,
  resumeUploadAfterMs: 30 * 1000,
} as const;

export const aiSentenceLimits = {
  maxSentences: 500,
  maxCharacters: 100_000,
} as const;

export interface DocumentUploadMetadata {
  readonly title: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
}

export interface DocumentUploadFormState {
  readonly error?: string;
  readonly notice?: string;
  readonly values?: {
    readonly title: string;
  };
}

export interface DocumentRenameFormState {
  readonly error?: string;
  readonly notice?: string;
}

export interface DocumentDeleteFormState {
  readonly error?: string;
}

export interface DocumentProcessFormState {
  readonly error?: string;
  readonly notice?: string;
}

export interface DocumentProcessingResult {
  readonly document_id: number;
  readonly status: "ready";
  readonly page_count: number | null;
  readonly word_count: number;
  readonly character_count: number;
  readonly sentence_count: number;
  readonly language_code: string;
  readonly extractor: string;
  readonly warnings: readonly string[];
}

export type DocumentUploadValidation =
  | { readonly ok: true; readonly value: DocumentUploadMetadata }
  | { readonly ok: false; readonly error: string };

export type DocumentTitleValidation =
  | { readonly ok: true; readonly value: string }
  | { readonly ok: false; readonly error: string };

export function validateDocumentTitle(rawTitle: string): DocumentTitleValidation {
  const title = rawTitle.trim();

  if (!title) {
    return { ok: false, error: "Enter a title for this learning material." };
  }

  if (title.length > documentUploadRules.maxTitleLength) {
    return {
      ok: false,
      error: `Keep the title under ${documentUploadRules.maxTitleLength} characters.`,
    };
  }

  return { ok: true, value: title };
}

export function validateDocumentFile(
  file: Omit<DocumentUploadMetadata, "title">,
): string | null {
  if (!file.fileName.trim() || file.sizeBytes <= 0) {
    return "Choose a PDF or DOCX file to upload.";
  }

  if (
    !documentUploadRules.allowedMimeTypes.includes(
      file.mimeType as (typeof documentUploadRules.allowedMimeTypes)[number],
    )
  ) {
    return "Only PDF and DOCX files are supported.";
  }

  if (file.sizeBytes > documentUploadRules.maxBytes) {
    return "The file must be 25 MB or smaller.";
  }

  return null;
}

export function validateDocumentUpload(
  metadata: DocumentUploadMetadata,
): DocumentUploadValidation {
  const titleValidation = validateDocumentTitle(metadata.title);

  if (!titleValidation.ok) {
    return titleValidation;
  }

  const fileError = validateDocumentFile(metadata);

  if (fileError) {
    return { ok: false, error: fileError };
  }

  return {
    ok: true,
    value: {
      ...metadata,
      title: titleValidation.value,
      fileName: metadata.fileName.trim(),
    },
  };
}

export interface CreateDocumentInput {
  readonly ownerId: string;
  readonly title: string;
  readonly fileName: string;
  readonly storagePath: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
}

export interface DocumentContentSummary {
  readonly sentenceCount: number;
  readonly wordCount: number;
  readonly characterCount: number;
  readonly pageCount: number | null;
  readonly warnings: readonly string[];
}

export interface DocumentContent extends DocumentContentSummary {
  readonly documentId: number;
  readonly text: string;
  readonly sentences: readonly string[];
  readonly languageCode: string;
  readonly extractedAt: string;
}

export interface DocumentStudySource {
  readonly id: number;
  readonly title: string;
  readonly fileName: string;
  readonly text: string;
  readonly sentenceCount: number;
}

export interface DocumentStudySourceOption {
  readonly id: number;
  readonly title: string;
  readonly fileName: string;
  readonly sentenceCount: number;
}

export interface DocumentRecord extends CreateDocumentInput {
  readonly id: number;
  readonly status: DocumentStatus;
  readonly errorMessage: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly content: DocumentContentSummary | null;
}

export interface ManagedDocumentSummary {
  readonly id: number;
  readonly title: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly status: DocumentStatus;
  readonly errorMessage: string | null;
  readonly createdAt: string;
  readonly content: DocumentContentSummary | null;
  readonly canRetry: boolean;
  readonly canDelete: boolean;
  readonly awaitingExtraction: boolean;
}

export function limitSentencesForAi(
  sentences: readonly string[],
): readonly string[] {
  const selected: string[] = [];
  let characters = 0;

  for (const sentence of sentences) {
    if (
      selected.length >= aiSentenceLimits.maxSentences ||
      characters + sentence.length > aiSentenceLimits.maxCharacters
    ) {
      break;
    }

    selected.push(sentence);
    characters += sentence.length;
  }

  return selected;
}

export class LearningDocument {
  constructor(private readonly record: DocumentRecord) {}

  get id(): number {
    return this.record.id;
  }

  get title(): string {
    return this.record.title;
  }

  get status(): DocumentStatus {
    return this.record.status;
  }

  get storagePath(): string {
    return this.record.storagePath;
  }

  get fileName(): string {
    return this.record.fileName;
  }

  get data(): DocumentRecord {
    return { ...this.record };
  }

  get content(): DocumentContentSummary | null {
    return this.record.content;
  }

  isProcessingStale(now: Date = new Date()): boolean {
    return (
      this.status === "processing" &&
      now.getTime() - Date.parse(this.record.updatedAt) >=
        documentProcessingRules.staleAfterMs
    );
  }

  isAwaitingExtraction(): boolean {
    return this.status === "uploaded" || this.status === "processing";
  }

  needsAutomaticProcessing(now: Date = new Date()): boolean {
    if (this.status === "uploaded") {
      return (
        now.getTime() - Date.parse(this.record.createdAt) >=
        documentProcessingRules.resumeUploadAfterMs
      );
    }

    return this.isProcessingStale(now);
  }

  canStartProcessing(now: Date = new Date()): boolean {
    return (
      this.status === "uploaded" ||
      this.status === "failed" ||
      this.isProcessingStale(now)
    );
  }

  canBeDeleted(now: Date = new Date()): boolean {
    return this.status !== "processing" || this.isProcessingStale(now);
  }

  toManagedSummary(now: Date = new Date()): ManagedDocumentSummary {
    return {
      id: this.record.id,
      title: this.record.title,
      fileName: this.record.fileName,
      mimeType: this.record.mimeType,
      sizeBytes: this.record.sizeBytes,
      status: this.record.status,
      errorMessage: this.record.errorMessage,
      createdAt: this.record.createdAt,
      content: this.record.content,
      // Only genuine failures need the student; everything else runs itself.
      canRetry: this.status === "failed",
      canDelete: this.canBeDeleted(now),
      awaitingExtraction: this.isAwaitingExtraction(),
    };
  }
}

export type OriginalFileKind = "pdf" | "docx";

export function originalFileKind(mimeType: string): OriginalFileKind {
  return mimeType === "application/pdf" ? "pdf" : "docx";
}

export function documentFileHref(documentId: number): string {
  return `/documents/${documentId}/file`;
}

export function documentDownloadHref(documentId: number): string {
  return `/documents/${documentId}/download`;
}
