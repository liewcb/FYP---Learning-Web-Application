"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { DocumentViewers } from "@/interfaces/services/document-viewer.interface";

const DocumentViewersContext = createContext<DocumentViewers | null>(null);

export function DocumentViewersProvider({
  viewers,
  children,
}: {
  readonly viewers: DocumentViewers;
  readonly children: ReactNode;
}) {
  return <DocumentViewersContext.Provider value={viewers}>{children}</DocumentViewersContext.Provider>;
}

export function useDocumentViewers(): DocumentViewers | null {
  return useContext(DocumentViewersContext);
}
