import Link from "next/link";

import type {
  SectionProgress,
  ContentAnalysisFormState,
  SavedContentAnalysis,
} from "@/models/analysis/content-analysis.model";
import type {
  DocumentRecord,
  DocumentStudySource,
  DocumentStudySourceOption,
  DocumentUploadFormState,
} from "@/models/document/document.model";
import { createStudentNavigation } from "@/models/home/home.model";
import type { Viewer } from "@/models/profile/profile.model";
import { ContentAnalysisTester } from "@/views/analysis/content-analysis-tester.view";
import type { SectionQuizAction } from "@/views/analysis/study-guide.view";
import { DocumentPreviewButton } from "@/views/documents/document-preview-button.view";
import {
  documentStatusLabels,
  documentTypeLabel,
  formatBytes,
  formatContentSummary,
  formatDocumentDate,
} from "@/views/documents/document-display";
import { DocumentTabs } from "@/views/documents/document-tabs.view";
import { DocumentUploadView } from "@/views/documents/document-upload.view";
import { ProcessingRefresher } from "@/views/documents/processing-refresher.view";
import { StudentTopbar } from "@/views/student/student-topbar.view";

interface DocumentsViewProps {
  readonly viewer: Viewer;
  readonly documents: readonly DocumentRecord[];
  readonly awaitingExtraction: boolean;
  readonly analysisSource: DocumentStudySource | null;
  readonly availableAnalysisSources: readonly DocumentStudySourceOption[];
  readonly savedAnalysis: SavedContentAnalysis | null;
  readonly sectionQuizAction?: SectionQuizAction;
  readonly sectionProgress?: readonly SectionProgress[];
  readonly uploadAction: (
    state: DocumentUploadFormState,
    formData: FormData,
  ) => Promise<DocumentUploadFormState>;
  readonly analysisAction: (
    state: ContentAnalysisFormState,
    formData: FormData,
  ) => Promise<ContentAnalysisFormState>;
  readonly signOutAction: () => Promise<void>;
}

export function DocumentsView({
  viewer,
  documents,
  awaitingExtraction,
  analysisSource,
  availableAnalysisSources,
  savedAnalysis,
  sectionQuizAction,
  sectionProgress,
  uploadAction,
  analysisAction,
  signOutAction,
}: DocumentsViewProps) {
  return (
    <main className="student-app">
      <StudentTopbar
        navigation={createStudentNavigation("My Documents")}
        displayName={viewer.displayName}
        initials={viewer.initials}
        avatarUrl={viewer.avatarUrl}
        signOutAction={signOutAction}
      />

      <div className="app-shell module-page-content">
        <header className="module-page-header">
          <div>
            <h1>Content analysis</h1>
            <p>
              Your private materials, ready for analysis and quizzes.
            </p>
          </div>
          <Link className="button button-outline" href="/quizzes">
            Open quiz generator <span aria-hidden="true">→</span>
          </Link>
        </header>

        <DocumentTabs active="workspace" documentCount={documents.length} />
        <ProcessingRefresher active={awaitingExtraction} />

        <section className="process-strip" aria-label="Document processing stages">
          <div className="complete">
            <span>1</span>
            <strong>Upload</strong>
            <small>Working now</small>
          </div>
          <div className="complete">
            <span>2</span>
            <strong>Extract text</strong>
            <small>Automatic after upload</small>
          </div>
          <div className="active">
            <span>3</span>
            <strong>Analyse</strong>
            <small>Ready documents can be analysed</small>
          </div>
          <div className="active">
            <span>4</span>
            <strong>Generate quiz</strong>
            <small>Ready documents can create quizzes</small>
          </div>
        </section>

        <section className="document-grid" aria-label="Document workspace">
          <DocumentUploadView action={uploadAction} />

          <article className="module-card document-library-card">
            <div className="module-card-heading">
              <span className="module-icon amber" aria-hidden="true">▤</span>
              <div>
                <h2>My documents</h2>
              </div>
              {documents.length > 0 ? (
                <Link className="text-action module-card-link" href="/documents/manage">
                  Manage all <span aria-hidden="true">→</span>
                </Link>
              ) : null}
            </div>

            {documents.length > 0 ? (
              <ul className="document-list">
                {documents.map((document) => (
                  <li key={document.id}>
                    <span className="document-type" aria-hidden="true">
                      {documentTypeLabel(document.mimeType)}
                    </span>
                    <div>
                      <DocumentPreviewButton
                        documentId={document.id}
                        title={document.title}
                        mimeType={document.mimeType}
                      />
                      <p>
                        {document.status === "ready" && document.content
                          ? formatContentSummary(document.content)
                          : document.fileName}{" "}
                        · {formatBytes(document.sizeBytes)} ·{" "}
                        {formatDocumentDate(document.createdAt)}
                      </p>
                      {document.status === "ready" ? (
                        <div className="document-row-actions">
                          <Link href={`/documents/${document.id}`}>
                            View material <span aria-hidden="true">→</span>
                          </Link>
                          <Link href={`/quizzes?documentId=${document.id}`}>
                            Make a quiz <span aria-hidden="true">→</span>
                          </Link>
                        </div>
                      ) : null}
                    </div>
                    <span className={`status-chip ${document.status}`}>
                      {documentStatusLabels[document.status]}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="document-empty">
                <span aria-hidden="true">□</span>
                <strong>No documents yet</strong>
                <p>Your first private upload will appear here.</p>
              </div>
            )}
          </article>
        </section>

        <ContentAnalysisTester
          key={analysisSource?.id ?? "manual-analysis"}
          action={analysisAction}
          source={analysisSource}
          availableSources={availableAnalysisSources}
          savedAnalysis={savedAnalysis}
          sectionQuizAction={sectionQuizAction}
          sectionProgress={sectionProgress}
        />
      </div>
    </main>
  );
}
