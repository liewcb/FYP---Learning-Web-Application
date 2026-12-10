export interface LibraryFileCopy {
  readonly submitterId: string;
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

export interface LibraryStorage {
  copyFromDocument(input: LibraryFileCopy): Promise<StoredLibraryFile>;
  upload(input: LibraryFileUpload): Promise<StoredLibraryFile>;
  remove(paths: readonly string[]): Promise<void>;
  createDownloadUrl(path: string, fileName: string): Promise<string>;
  createViewUrl(path: string): Promise<string>;
}