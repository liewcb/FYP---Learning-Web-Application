import type { ComponentType } from "react";

export interface PdfViewerProps {
  readonly data: ArrayBuffer;
  readonly page: number;
  readonly zoom: number;
  readonly find?: { readonly query: string } | null;
  readonly onFind?: (page: number | null) => void;
  readonly onLoaded: (pageCount: number) => void;
  readonly onError: () => void;
}

export interface DocxViewerProps {
  readonly data: ArrayBuffer;
  readonly scrollTo: { readonly fraction: number } | null;
  readonly onScroll: (fraction: number) => void;
  readonly find?: { readonly query: string } | null;
  readonly onFind?: (found: boolean) => void;
  readonly onLoaded: () => void;
  readonly onError: () => void;
}

export interface DocumentViewers {
  readonly Pdf: ComponentType<PdfViewerProps>;
  readonly Docx: ComponentType<DocxViewerProps>;
}
