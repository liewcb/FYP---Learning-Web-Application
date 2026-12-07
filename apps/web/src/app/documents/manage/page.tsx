import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { signOutAction } from "@/app/auth/actions";
import {
  deleteDocumentAction,
  processDocumentAction,
  renameDocumentAction,
} from "@/app/documents/actions";
import { ConnectedDocumentViewers } from "@/app/documents/connected-document-viewers";
import {
  createSubjectAction,
  deleteSubjectAction,
  moveDocumentToSubjectAction,
  renameSubjectAction,
} from "@/app/revision/actions";
import {
  createDocumentController,
  createProfileController,
  createRevisionController,
} from "@/lib/dependencies/server";
import { adminBasePath } from "@/models/admin/admin.model";
import { authRoutes } from "@/models/auth/auth-routes";
import { DocumentManagerView } from "@/views/documents/document-manager.view";
import type { DocumentFolderActions } from "@/views/documents/document-manager-list.view";

// Folders are the student's study subjects, shared with the dashboard.
const folderActions: DocumentFolderActions = {
  createFolder: createSubjectAction,
  renameFolder: renameSubjectAction,
  deleteFolder: deleteSubjectAction,
  moveDocument: moveDocumentToSubjectAction,
};

export const metadata: Metadata = {
  title: "Manage documents",
};

export default async function ManageDocumentsPage() {
  const profiles = await createProfileController();
  const viewer = await profiles.currentViewer();

  if (!viewer) {
    redirect(authRoutes.signIn);
  }

  if (viewer.role === "admin") {
    redirect(adminBasePath);
  }

  const controller = await createDocumentController();
  const revision = await createRevisionController();
  const [documents, { folders, folderOf }] = await Promise.all([
    controller.listForManagement(),
    revision.documentFolders(),
  ]);

  return (
    <ConnectedDocumentViewers>
      <DocumentManagerView
        viewer={viewer}
        documents={documents}
        folders={folders}
        folderOf={folderOf}
        folderActions={folderActions}
        processAction={processDocumentAction}
        renameAction={renameDocumentAction}
        deleteAction={deleteDocumentAction}
        signOutAction={signOutAction}
      />
    </ConnectedDocumentViewers>
  );
}
