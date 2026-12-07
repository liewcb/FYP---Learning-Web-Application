export interface LibraryFileCopy {
  readonly submitterId: string;
  /** Path in the learning-materials bucket. */
  readonly sourcePath: string;
  readonly fileName: string;
  readonly mimeType: string;
}

export interface LibraryFileUpload {
  readonly submitterId: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly body: Blob;
}

export interface StoredLibraryFile {
  readonly path: string;
}

/** Private-file operations required by the library use case. */
export interface LibraryStorage {
  /** Copies a student's document so the original stays private. */
  copyFromDocument(input: LibraryFileCopy): Promise<StoredLibraryFile>;
  /** Stores a file uploaded straight to the library (not in My Documents). */
  upload(input: LibraryFileUpload): Promise<StoredLibraryFile>;
  remove(paths: readonly string[]): Promise<void>;
  /** Short-lived link that downloads the file under its original name. */
  createDownloadUrl(path: string, fileName: string): Promise<string>;
  /** Short-lived link that shows the file (for the in-page preview) instead of saving it. */
  createViewUrl(path: string): Promise<string>;
}