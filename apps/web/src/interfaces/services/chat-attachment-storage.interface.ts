export interface ChatAttachmentUpload {
  readonly conversationId: number;
  readonly fileName: string;
  readonly mimeType: string;
  readonly body: Blob;
}

export interface ChatDocumentCopy {
  readonly conversationId: number;
  readonly sourcePath: string;
  readonly fileName: string;
  readonly mimeType: string;
}

export interface StoredChatAttachment {
  readonly path: string;
}

export interface ChatAttachmentStorage {
  upload(input: ChatAttachmentUpload): Promise<StoredChatAttachment>;
  copyFromDocument(input: ChatDocumentCopy): Promise<StoredChatAttachment>;
  remove(paths: readonly string[]): Promise<void>;
  download(path: string): Promise<Blob>;
  createPreviewUrl(path: string): Promise<string>;
  createDownloadUrl(path: string, fileName: string): Promise<string>;
}
