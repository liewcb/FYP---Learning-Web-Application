"use client";

import { useState, type DragEvent, type ReactNode } from "react";

import {
  documentStatuses,
  type DocumentStatus,
  type ManagedDocumentSummary,
} from "@/models/document/document.model";
import {
  subjectColours,
  type RevisionActionState,
  type StudySubject,
} from "@/models/revision/revision.model";
import { documentStatusLabels } from "@/views/documents/document-display";
import {
  ManagedDocumentRow,
  type ManagedDocumentActions,
} from "@/views/documents/managed-document-row.view";
import {
  RevisionConfirmDialog,
  SubjectDialog,
  type RevisionConfirmRequest,
  type SubjectFormRequest,
} from "@/views/revision/revision-dialog.view";

/**
 * Folders are the student's study subjects: the same groups the dashboard's
 * Sources pane uses, so a document moved here is grouped there too.
 */
export interface DocumentFolderActions {
  readonly createFolder: (name: string, colour: string) => Promise<RevisionActionState<StudySubject>>;
  readonly renameFolder: (folderId: number, name: string) => Promise<RevisionActionState>;
  readonly deleteFolder: (folderId: number) => Promise<RevisionActionState>;
  readonly moveDocument: (documentId: number, folderId: number | null) => Promise<RevisionActionState>;
}

interface DocumentManagerListProps extends ManagedDocumentActions {
  readonly documents: readonly ManagedDocumentSummary[];
  readonly folders: readonly StudySubject[];
  /** The folder each document is in, by document id. */
  readonly folderOf: Readonly<Record<number, number | null>>;
  readonly folderActions: DocumentFolderActions;
}

type StatusFilter = DocumentStatus | "all";
/** Which documents are listed: all, those in no folder, or one folder's. */
type FolderView = "all" | "none" | number;

const dragType = "application/x-athenix-document";
const genericError = "Something went wrong. Please try again.";

function sortFolders(list: readonly StudySubject[]): StudySubject[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name));
}

function FolderButton({
  label,
  count,
  icon,
  active,
  dropTarget,
  dragOver,
  onSelect,
  onDragState,
  onDropDocument,
}: {
  readonly label: string;
  readonly count: number;
  readonly icon: ReactNode;
  readonly active: boolean;
  /** "All documents" is not somewhere a document can be moved to. */
  readonly dropTarget: boolean;
  readonly dragOver: boolean;
  readonly onSelect: () => void;
  readonly onDragState: (over: boolean) => void;
  readonly onDropDocument: (documentId: number) => void;
}) {
  function accepts(event: DragEvent) {
    return dropTarget && event.dataTransfer.types.includes(dragType);
  }

  return (
    <li>
      <button
        className={dragOver ? "document-folder drag-over" : "document-folder"}
        type="button"
        aria-pressed={active}
        onClick={onSelect}
        onDragOver={(event) => {
          if (accepts(event)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            onDragState(true);
          }
        }}
        onDragLeave={() => onDragState(false)}
        onDrop={(event) => {
          if (!accepts(event)) {
            return;
          }

          event.preventDefault();
          onDragState(false);
          const documentId = Number(event.dataTransfer.getData(dragType));

          if (Number.isSafeInteger(documentId) && documentId > 0) {
            onDropDocument(documentId);
          }
        }}
      >
        {icon}
        <span className="document-folder-name">{label}</span>
        <span className="document-folder-count">{count}</span>
      </button>
    </li>
  );
}

export function DocumentManagerList({
  documents,
  folders: initialFolders,
  folderOf: initialFolderOf,
  folderActions,
  processAction,
  renameAction,
  deleteAction,
}: DocumentManagerListProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [view, setView] = useState<FolderView>("all");
  const [folders, setFolders] = useState<readonly StudySubject[]>(() => sortFolders(initialFolders));
  const [folderOf, setFolderOf] = useState<Readonly<Record<number, number | null>>>(initialFolderOf);
  const [message, setMessage] = useState<{ readonly kind: "notice" | "error"; readonly text: string } | null>(null);
  const [folderForm, setFolderForm] = useState<SubjectFormRequest | null>(null);
  const [confirm, setConfirm] = useState<RevisionConfirmRequest | null>(null);
  const [dragOver, setDragOver] = useState<FolderView | null>(null);

  const folderIdOf = (document: ManagedDocumentSummary) => folderOf[document.id] ?? null;
  const currentFolder = typeof view === "number" ? (folders.find((folder) => folder.id === view) ?? null) : null;
  const inView = documents.filter((document) =>
    view === "all" ? true : view === "none" ? folderIdOf(document) === null : folderIdOf(document) === view,
  );
  const normalisedQuery = query.trim().toLowerCase();
  const visibleDocuments = inView.filter(
    (document) =>
      (status === "all" || document.status === status) &&
      (!normalisedQuery ||
        document.title.toLowerCase().includes(normalisedQuery) ||
        document.fileName.toLowerCase().includes(normalisedQuery)),
  );
  const countIn = (folderId: number | null) =>
    documents.filter((document) => folderIdOf(document) === folderId).length;
  const viewTitle = view === "all" ? "All documents" : view === "none" ? "No folder" : (currentFolder?.name ?? "Folder");

  async function move(documentId: number, folderId: number | null) {
    const document = documents.find((item) => item.id === documentId);
    const previous = folderOf[documentId] ?? null;

    if (!document || previous === folderId) {
      return;
    }

    setFolderOf((current) => ({ ...current, [documentId]: folderId }));
    const result = await folderActions
      .moveDocument(documentId, folderId)
      .catch((): RevisionActionState => ({ error: genericError }));

    if (result.error) {
      setFolderOf((current) => ({ ...current, [documentId]: previous }));
      setMessage({ kind: "error", text: result.error });
      return;
    }

    const target = folders.find((folder) => folder.id === folderId);
    setMessage({
      kind: "notice",
      text: target ? `Moved “${document.title}” to ${target.name}.` : `Took “${document.title}” out of its folder.`,
    });
  }

  function createFolder() {
    setFolderForm({
      mode: "create",
      name: "",
      colour: subjectColours[folders.length % subjectColours.length],
      onSubmit: async (name, colour) => {
        const result = await folderActions
          .createFolder(name, colour)
          .catch((): RevisionActionState<StudySubject> => ({ error: genericError }));

        if (!result.value) {
          return result.error ?? genericError;
        }

        const folder = result.value;
        setFolders((list) => sortFolders([...list, folder]));
        setView(folder.id);
        setMessage({ kind: "notice", text: `Created ${folder.name}. Drag documents onto it, or use a document's Folder menu.` });
        return null;
      },
    });
  }

  function renameFolder(folder: StudySubject) {
    setFolderForm({
      mode: "rename",
      name: folder.name,
      colour: folder.colour,
      onSubmit: async (name) => {
        const result = await folderActions
          .renameFolder(folder.id, name)
          .catch((): RevisionActionState => ({ error: genericError }));

        if (result.error) {
          return result.error;
        }

        const trimmed = name.trim();
        setFolders((list) => sortFolders(list.map((item) => (item.id === folder.id ? { ...item, name: trimmed } : item))));
        setMessage({ kind: "notice", text: `Renamed to ${trimmed}.` });
        return null;
      },
    });
  }

  function deleteFolder(folder: StudySubject) {
    setConfirm({
      title: `Delete “${folder.name}”?`,
      body: "Its documents and notes are kept. They just won’t be in a folder any more.",
      confirmLabel: "Delete folder",
      onConfirm: () => {
        void (async () => {
          const result = await folderActions
            .deleteFolder(folder.id)
            .catch((): RevisionActionState => ({ error: genericError }));

          if (result.error) {
            setMessage({ kind: "error", text: result.error });
            return;
          }

          setFolders((list) => list.filter((item) => item.id !== folder.id));
          setFolderOf((current) =>
            Object.fromEntries(Object.entries(current).map(([id, folderId]) => [id, folderId === folder.id ? null : folderId])),
          );
          setView("all");
          setMessage({ kind: "notice", text: `Deleted ${folder.name}. Its documents are in No folder.` });
        })();
      },
    });
  }

  const folderButton = (target: FolderView, label: string, count: number, icon: ReactNode) => (
    <FolderButton
      key={String(target)}
      label={label}
      count={count}
      icon={icon}
      active={view === target}
      dropTarget={target !== "all"}
      dragOver={dragOver === target}
      onSelect={() => setView(target)}
      onDragState={(over) => setDragOver((current) => (over ? target : current === target ? null : current))}
      onDropDocument={(documentId) => void move(documentId, target === "none" ? null : (target as number))}
    />
  );

  return (
    <div className="document-manager-layout">
      <nav className="document-folders" aria-label="Folders">
        <div className="document-folders-head">
          <h2>Folders</h2>
          <button className="text-action" type="button" onClick={createFolder}>
            + New folder
          </button>
        </div>
        <ul>
          {folderButton("all", "All documents", documents.length, (
            <span className="rev-subject-dot none" aria-hidden="true">A</span>
          ))}
          {folders.map((folder) =>
            folderButton(folder.id, folder.name, countIn(folder.id), (
              <span className={`rev-subject-dot ${folder.colour}`} aria-hidden="true">
                {folder.name.slice(0, 1).toUpperCase()}
              </span>
            )),
          )}
          {folderButton("none", "No folder", countIn(null), (
            <span className="document-folder-none" aria-hidden="true" />
          ))}
        </ul>
        <p className="document-folders-hint">
          {folders.length === 0
            ? "Make folders such as a subject or a semester. The dashboard groups your documents by them too."
            : "Drag a document onto a folder, or use its Folder menu."}
        </p>
      </nav>

      <article className="module-card document-manager-card">
        <div className="document-manager-heading">
          <div>
            <h2>{viewTitle}</h2>
            <p>
              {visibleDocuments.length === inView.length
                ? `${inView.length} ${inView.length === 1 ? "document" : "documents"}`
                : `${visibleDocuments.length} of ${inView.length} documents`}
            </p>
          </div>
          {currentFolder ? (
            <div className="document-folder-actions">
              <button className="text-action" type="button" onClick={() => renameFolder(currentFolder)}>
                Rename folder
              </button>
              <button className="text-action danger" type="button" onClick={() => deleteFolder(currentFolder)}>
                Delete folder
              </button>
            </div>
          ) : null}
        </div>

        {message ? (
          <p className={message.kind === "error" ? "form-alert" : "form-notice"} role={message.kind === "error" ? "alert" : "status"}>
            {message.text}
          </p>
        ) : null}

        <div className="document-manager-toolbar">
          <div className="form-field">
            <label htmlFor="document-search">Search</label>
            <input
              id="document-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Title or file name"
            />
          </div>
          <div className="form-field">
            <label htmlFor="document-status-filter">Status</label>
            <select
              id="document-status-filter"
              value={status}
              onChange={(event) => setStatus(event.target.value as StatusFilter)}
            >
              <option value="all">All statuses</option>
              {documentStatuses.map((value) => (
                <option key={value} value={value}>
                  {documentStatusLabels[value]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleDocuments.length > 0 ? (
          <ul className="document-list managed-document-list">
            {visibleDocuments.map((document) => (
              <ManagedDocumentRow
                key={document.id}
                document={document}
                folders={folders}
                folderId={folderIdOf(document)}
                onMove={(folderId) => void move(document.id, folderId)}
                dragType={dragType}
                processAction={processAction}
                renameAction={renameAction}
                deleteAction={deleteAction}
              />
            ))}
          </ul>
        ) : inView.length === 0 && view !== "all" ? (
          <div className="document-empty">
            <span aria-hidden="true">▢</span>
            <strong>{view === "none" ? "Every document is in a folder" : "This folder is empty"}</strong>
            <p>
              {view === "none"
                ? "Documents you take out of a folder appear here."
                : "Drag documents onto this folder, or choose it in a document's Folder menu."}
            </p>
          </div>
        ) : (
          <div className="document-empty">
            <span aria-hidden="true">⌕</span>
            <strong>No matching documents</strong>
            <p>Try a different search term or status filter.</p>
          </div>
        )}
      </article>

      <SubjectDialog request={folderForm} onClose={() => setFolderForm(null)} />
      <RevisionConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
