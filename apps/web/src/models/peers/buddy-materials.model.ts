import type { LibraryMaterial } from "@/models/library/library.model";

export const buddyMaterialsLimit = 20;

export const buddyMaterialsPreview = 3;

export interface BuddySharedMaterial {
  readonly id: number;
  readonly title: string;
  readonly subjectName: string;
  readonly moduleCode: string | null;
  readonly downloadCount: number;
  readonly publishedAt: string | null;
}

export type BuddySharedMaterials =
  | {
      readonly status: "ready";
      readonly total: number;
      readonly materials: readonly BuddySharedMaterial[];
    }
  | { readonly status: "private" }
  | { readonly status: "failed" };

export function toBuddySharedMaterial(material: LibraryMaterial): BuddySharedMaterial {
  return {
    id: material.id,
    title: material.title,
    subjectName: material.subjectName,
    moduleCode: material.moduleCode,
    downloadCount: material.downloadCount,
    publishedAt: material.publishedAt,
  };
}

export function libraryMaterialHref(id: number): string {
  return `/library/${id}`;
}
