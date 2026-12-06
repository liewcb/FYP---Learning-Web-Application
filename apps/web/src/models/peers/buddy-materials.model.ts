import type { LibraryMaterial } from "@/models/library/library.model";

/**
 * What a student has shared in the Library, as shown on their study-buddy
 * profile. Only published materials are listed. Students who keep themselves
 * out of buddy recommendations appear in the Library as "A student", so their
 * profile does not list what they shared either.
 */

/** Newest materials loaded for a profile; the total is counted separately. */
export const buddyMaterialsLimit = 20;

/** Shown before "Show all". */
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
      /** All published materials, which may be more than are listed. */
      readonly total: number;
      readonly materials: readonly BuddySharedMaterial[];
    }
  /** The student shares anonymously, so nothing is listed. */
  | { readonly status: "private" }
  | { readonly status: "failed" };

/** Only what the profile shows: not review notes, file paths or the like. */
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
