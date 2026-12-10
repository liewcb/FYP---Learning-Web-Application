import type {
  CreateStudyHighlightInput,
  HighlightColour,
  StudyHighlight,
} from "@/models/revision/highlight.model";
import type {
  CreateStudyNoteInput,
  ReadingProgress,
  RevisionAnalysis,
  StudyNote,
  StudySubject,
  SubjectColour,
  UpdateStudyNoteInput,
} from "@/models/revision/revision.model";

export interface RevisionRepository {
  listSubjects(): Promise<StudySubject[]>;
  createSubject(ownerId: string, name: string, colour: SubjectColour): Promise<StudySubject>;
  renameSubject(subjectId: number, name: string): Promise<void>;
  deleteSubject(subjectId: number): Promise<void>;
  listDocumentSubjects(): Promise<Map<number, number | null>>;
  setDocumentSubject(documentId: number, subjectId: number | null): Promise<void>;

  listNotes(limit: number): Promise<StudyNote[]>;
  createNote(input: CreateStudyNoteInput): Promise<StudyNote>;
  updateNote(noteId: number, input: UpdateStudyNoteInput): Promise<StudyNote>;
  deleteNote(noteId: number): Promise<void>;

  listHighlights(documentId: number): Promise<StudyHighlight[]>;
  addHighlight(input: CreateStudyHighlightInput): Promise<StudyHighlight>;
  recolourHighlight(highlightId: number, colour: HighlightColour): Promise<void>;
  removeHighlights(highlightIds: readonly number[]): Promise<void>;

  listProgress(): Promise<ReadingProgress[]>;
  recordProgress(documentId: number, sentenceIndex: number): Promise<number | null>;
  listActivityDays(limit: number): Promise<string[]>;

  findLatestAnalysis(documentId: number): Promise<{
    readonly analysis: RevisionAnalysis | null;
    readonly running: boolean;
  }>;
}
