export interface StoredDocumentFile {
  readonly path: string;
}

export interface DocumentFileUpload {
  readonly ownerId: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly body: Blob;
}

export interface DocumentStorage {
  upload(input: DocumentFileUpload): Promise<StoredDocumentFile>;
  remove(path: string): Promise<void>;
  createDownloadUrl(path: string, fileName: string): Promise<string>;
  createViewUrl(path: string): Promise<string>;
}
