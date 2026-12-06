"use client";

import Link from "next/link";
import { useState } from "react";

import {
  buddyMaterialsPreview,
  libraryMaterialHref,
  type BuddySharedMaterial,
  type BuddySharedMaterials,
} from "@/models/peers/buddy-materials.model";

/** Null until the profile is first opened. */
export type BuddyMaterialsLoad = BuddySharedMaterials | { readonly status: "loading" } | null;

function materialLine(material: BuddySharedMaterial): string {
  const downloads = `${material.downloadCount} download${material.downloadCount === 1 ? "" : "s"}`;

  return [material.subjectName, material.moduleCode, downloads].filter(Boolean).join(" · ");
}

/** "Shared in the library" on a study-buddy profile. */
export function BuddySharedMaterialsSection({
  state,
  onRetry,
}: {
  readonly state: BuddyMaterialsLoad;
  readonly onRetry: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const ready = state?.status === "ready" ? state : null;
  const listed = ready ? (showAll ? ready.materials : ready.materials.slice(0, buddyMaterialsPreview)) : [];
  const hiddenCount = ready ? ready.materials.length - listed.length : 0;

  return (
    <section className="buddy-profile-section" aria-busy={state === null || state.status === "loading"}>
      <h3>
        Shared in the library
        {ready && ready.total > 0 ? <span className="buddy-materials-count">{ready.total}</span> : null}
      </h3>

      {state === null || state.status === "loading" ? (
        <p className="buddy-materials-note">Loading…</p>
      ) : state.status === "private" ? (
        <p className="buddy-materials-note">This student shares library materials anonymously.</p>
      ) : state.status === "failed" ? (
        <p className="buddy-materials-note">
          Shared materials could not be loaded.{" "}
          <button className="text-action" type="button" onClick={onRetry}>
            Try again
          </button>
        </p>
      ) : state.total === 0 ? (
        <p className="buddy-materials-note">No materials shared in the library yet.</p>
      ) : (
        <>
          <ul className="buddy-materials">
            {listed.map((material) => (
              <li key={material.id}>
                <Link className="buddy-material" href={libraryMaterialHref(material.id)}>
                  <strong>{material.title}</strong>
                  <small>{materialLine(material)}</small>
                </Link>
              </li>
            ))}
          </ul>
          {hiddenCount > 0 ? (
            <button className="text-action buddy-materials-more" type="button" onClick={() => setShowAll(true)}>
              Show all {ready!.materials.length}
            </button>
          ) : null}
          {showAll && state.total > state.materials.length ? (
            <p className="buddy-materials-note">
              Showing the {state.materials.length} newest of {state.total}.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
