import type {
  LibraryBrowseFilters,
  LibraryEvent,
  LibraryMaterial,
  LibraryReviewFilter,
  LibraryStatus,
  LibrarySubmission,
} from "@/models/library/library.model";

export interface CreateLibrarySubmissionInput extends Omit<LibrarySubmission, "documentId"> {
  readonly sourceDocumentId: number | null;
  readonly submittedBy: string;
  readonly storagePath: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
}

export interface LibraryDecisionInput {
  readonly materialId: number;
  readonly reviewerId: string;
  readonly from: LibraryStatus;
  readonly to: LibraryStatus;
  readonly note: string | null;
}

export interface LibraryRepository {
  listPublished(filters: LibraryBrowseFilters, limit: number): Promise<LibraryMaterial[]>;
  listPublishedSubjects(): Promise<string[]>;
  listPublishedBy(
    submitterId: string,
    limit: number,
  ): Promise<{ readonly materials: LibraryMaterial[]; readonly total: number }>;
  listMine(viewerId: string): Promise<LibraryMaterial[]>;
  listForReview(status: LibraryReviewFilter, limit: number): Promise<LibraryMaterial[]>;
  countByStatus(): Promise<Record<LibraryReviewFilter, number>>;
  findById(id: number): Promise<LibraryMaterial | null>;
  findStorage(
    id: number,
  ): Promise<{ readonly path: string; readonly fileName: string; readonly submittedBy: string } | null>;
  listEvents(materialId: number): Promise<LibraryEvent[]>;
  createSubmission(input: CreateLibrarySubmissionInput): Promise<number>;
  decide(input: LibraryDecisionInput): Promise<boolean>;
  withdraw(materialId: number, reason: string | null): Promise<string | null>;
  recordView(id: number): Promise<void>;
  recordDownload(id: number): Promise<void>;
}