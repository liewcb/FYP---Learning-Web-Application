"use client";

import { useRef, useState, type MouseEvent, type ReactNode } from "react";

import { originalFileKind } from "@/models/document/document.model";
import { libraryDownloadHref, libraryFileHref } from "@/models/library/library.model";
import { OriginalDocumentViewer } from "@/views/documents/original-document-viewer.view";

interface LibraryPreviewButtonProps {
  readonly materialId: number;
  readonly title: string;
  readonly mimeType: string;
  readonly className?: string;
  /** What the button shows; "Preview" by default. */
  readonly children?: ReactNode;
}

/** Opens a library material's PDF or Word file in a window over the page. */
export function LibraryPreviewButton({
  materialId,
  title,
  mimeType,
  className = "button button-outline",
  children,
}: LibraryPreviewButtonProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  function show() {
    setOpen(true);
    // The viewer mounts with the window, so the file loads only when asked.
    requestAnimationFrame(() => dialogRef.current?.showModal());
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    event.stopPropagation();

    if (event.target === event.currentTarget) {
      dialogRef.current?.close();
    }
  }

  return (
    <>
      <button className={className} type="button" onClick={show} title={`Preview ${title}`}>
        {children ?? "Preview"}
      </button>
      <dialog
        className="buddy-dialog original-viewer-dialog"
        ref={dialogRef}
        aria-label={`Preview of ${title}`}
        onClose={(event) => {
          event.stopPropagation();
          setOpen(false);
        }}
        onCancel={(event) => event.stopPropagation()}
        onClick={closeOnBackdrop}
      >
        {open ? (
          <div className="original-viewer-window">
            <header className="original-viewer-window-header">
              <h2>{title}</h2>
              <button
                className="buddy-dialog-close"
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Close"
              >
                ×
              </button>
            </header>
            <OriginalDocumentViewer
              fileHref={libraryFileHref(materialId)}
              downloadHref={libraryDownloadHref(materialId)}
              kind={originalFileKind(mimeType)}
              title={title}
            />
          </div>
        ) : null}
      </dialog>
    </>
  );
}
