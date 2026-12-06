"use client";

import { useMemo, useRef, useState, type MouseEvent } from "react";

import type { StudyGuide } from "@/models/analysis/content-analysis.model";
import {
  layoutConceptMap,
  type ConceptMapLayout,
  type MapBox,
} from "@/models/analysis/concept-map.model";

interface ConceptMapViewProps {
  readonly guide: StudyGuide;
  /** Shown in the top box, usually the document title. */
  readonly rootLabel: string;
}

/** Section colours cycle after eight sections. */
const paletteSize = 8;

function colourClass(sectionIndex: number | null): string {
  return sectionIndex === null ? "cm-none" : `cm-s${sectionIndex % paletteSize}`;
}

function BoxShape({ box }: { readonly box: MapBox }) {
  const left = box.x - box.width / 2;

  if (box.kind === "section") {
    return (
      <ellipse cx={box.x} cy={box.y + box.height / 2} rx={box.width / 2} ry={box.height / 2} />
    );
  }

  return (
    <rect
      x={left}
      y={box.y}
      width={box.width}
      height={box.height}
      rx={box.kind === "root" ? 14 : 10}
    />
  );
}

interface MapState {
  readonly layout: ConceptMapLayout;
  readonly byId: ReadonlyMap<string, MapBox>;
  readonly selected: string | null;
}

function useMapState(guide: StudyGuide, rootLabel: string) {
  const layout = useMemo(() => layoutConceptMap(guide, rootLabel), [guide, rootLabel]);
  const byId = useMemo(() => new Map(layout.boxes.map((box) => [box.id, box])), [layout]);

  return { layout, byId };
}

function linksOf({ layout, selected }: Pick<MapState, "layout" | "selected">) {
  const relations = layout.links.filter((link) => link.relation !== null);
  const touching = selected
    ? relations.filter((link) => link.from === selected || link.to === selected)
    : [];

  return { relations, touching, linked: new Set(touching.flatMap((link) => [link.from, link.to])) };
}

/** The drawing itself; `zoom` scales it for the full-screen view. */
function ConceptMapSvg({
  layout,
  byId,
  selected,
  onSelect,
  zoom,
  markerId,
}: MapState & {
  readonly onSelect: (id: string | null) => void;
  readonly zoom: number;
  readonly markerId: string;
}) {
  const { relations, linked } = linksOf({ layout, selected });
  const concepts = layout.boxes.filter((box) => box.kind === "concept");
  const isDim = (id: string) => selected !== null && !linked.has(id) && id !== selected;

  return (
    <svg
      className="concept-map-canvas"
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      width={Math.round(layout.width * zoom)}
      height={Math.round(layout.height * zoom)}
      role="img"
      aria-label={`Concept map with ${concepts.length} concepts in ${layout.lanes.length} sections and ${relations.length} relationships`}
    >
      <defs>
        <marker
          id={`concept-arrow-${markerId}`}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 z" />
        </marker>
      </defs>

      {layout.lanes.map((lane, index) => (
        <rect
          key={`lane-${index}`}
          className={`concept-lane ${colourClass(lane.sectionIndex)}`}
          x={lane.x}
          y={byId.get(`section:${index}`)?.y ?? 0}
          width={lane.width}
          height={layout.height - (byId.get(`section:${index}`)?.y ?? 0) - 14}
          rx={16}
        />
      ))}

      {layout.links.map((link) => {
        const active = selected !== null && (link.from === selected || link.to === selected);
        const dim = selected !== null && !active;

        return (
          <g
            key={link.id}
            className={`concept-link ${link.kind}${active ? " active" : ""}${dim ? " dim" : ""}`}
          >
            <path d={link.path} markerEnd={link.relation ? `url(#concept-arrow-${markerId})` : undefined} />
            {link.relation && (!dim || active) ? (
              <text x={link.labelX} y={link.labelY} textAnchor={link.labelAnchor}>
                {link.relation}
              </text>
            ) : null}
          </g>
        );
      })}

      {layout.boxes.map((box) => {
        const clickable = box.kind === "concept";
        const textTop = box.y + box.height / 2 - ((box.lines.length - 1) * 15) / 2 + 4;

        return (
          <g
            key={box.id}
            className={`concept-box ${box.kind} ${colourClass(box.sectionIndex)}${box.id === selected ? " selected" : ""}${isDim(box.id) && box.kind === "concept" ? " dim" : ""}`}
            {...(clickable
              ? {
                  role: "button",
                  tabIndex: 0,
                  "aria-label": `${box.label}${box.definition ? `: ${box.definition}` : ""}`,
                  "aria-pressed": box.id === selected,
                  onClick: () => onSelect(box.id === selected ? null : box.id),
                  onKeyDown: (event: React.KeyboardEvent) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect(box.id === selected ? null : box.id);
                    }
                  },
                }
              : {})}
          >
            <BoxShape box={box} />
            <text textAnchor="middle">
              {box.lines.map((line, index) => (
                <tspan key={index} x={box.x} y={textTop + index * 15}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Definition, links and source sentences of the selected concept. */
function ConceptMapDetail({
  guide,
  layout,
  byId,
  selected,
}: MapState & { readonly guide: StudyGuide }) {
  const { relations, touching } = linksOf({ layout, selected });
  const selectedBox = selected ? byId.get(selected) ?? null : null;
  const sources = [
    ...new Map(
      touching.flatMap((link) => link.sources).map((source) => [source.index, source.text]),
    ).values(),
  ].slice(0, 4);

  return (
    <div className="concept-map-detail" aria-live="polite">
      {selectedBox ? (
        <>
          <h4>
            <span className={`concept-map-dot ${colourClass(selectedBox.sectionIndex)}`} aria-hidden="true" />
            {selectedBox.label}
          </h4>
          {selectedBox.sectionIndex !== null ? (
            <p className="concept-map-section">
              Section {selectedBox.sectionIndex + 1}: {guide.sections[selectedBox.sectionIndex]?.title}
            </p>
          ) : null}
          {selectedBox.definition ? <p>{selectedBox.definition}</p> : null}
          {touching.length > 0 ? (
            <ul className="concept-map-links">
              {touching.map((link) => (
                <li key={link.id}>
                  {byId.get(link.from)?.label} <em>{link.relation}</em> {byId.get(link.to)?.label}
                </li>
              ))}
            </ul>
          ) : (
            <p className="concept-map-hint">A key term of this section with no direct links.</p>
          )}
          {sources.length > 0 ? (
            <details className="study-guide-source">
              <summary>From your material</summary>
              {sources.map((sentence) => (
                <blockquote key={sentence}>{sentence}</blockquote>
              ))}
            </details>
          ) : null}
        </>
      ) : (
        <>
          <p className="concept-map-hint">
            Click a concept to see its definition, its links and the sentences they come from.
          </p>
          <details>
            <summary>All {relations.length} relationships as text</summary>
            <ul className="concept-map-links">
              {relations.map((link) => (
                <li key={link.id}>
                  {byId.get(link.from)?.label} <em>{link.relation}</em> {byId.get(link.to)?.label}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </div>
  );
}

const zoomSteps = [0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5, 1.75, 2] as const;

/**
 * The study guide's structured knowledge as a hierarchical concept map: the
 * material at the top, its sections below, and each section's concepts in a
 * column. Clicking a concept shows its definition, links and source sentences.
 * "Open full map" shows it in a window over the page with zoom controls, like
 * opening a document from My Documents.
 */
export function ConceptMapView({ guide, rootLabel }: ConceptMapViewProps) {
  const { layout, byId } = useMapState(guide, rootLabel);
  const [selected, setSelected] = useState<string | null>(null);
  const [fullOpen, setFullOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const concepts = layout.boxes.filter((box) => box.kind === "concept");
  const state = { layout, byId, selected };

  if (concepts.length === 0) {
    return (
      <p className="quiz-local-note" role="status">
        This study guide has no concept map. Press Analyse again to create one.
      </p>
    );
  }

  /** Largest zoom at which the whole map fits the window. */
  function fit() {
    const stage = stageRef.current;

    if (stage) {
      const scale = Math.min(
        (stage.clientWidth - 24) / layout.width,
        (stage.clientHeight - 24) / layout.height,
      );
      setZoom(Math.max(0.4, Math.min(2, Math.round(scale * 100) / 100)));
    }
  }

  function openFull() {
    setFullOpen(true);
    requestAnimationFrame(() => {
      dialogRef.current?.showModal();
      requestAnimationFrame(fit);
    });
  }

  function step(direction: 1 | -1) {
    const next =
      direction > 0
        ? zoomSteps.find((value) => value > zoom + 0.001)
        : [...zoomSteps].reverse().find((value) => value < zoom - 0.001);

    if (next) setZoom(next);
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    // Clicks inside this window must not reach a window it was opened from.
    event.stopPropagation();
    if (event.target === event.currentTarget) dialogRef.current?.close();
  }

  return (
    <div className="concept-map">
      <div className="concept-map-toolbar">
        <span>
          {concepts.length} concepts · {layout.lanes.length} sections
        </span>
        <button className="text-action" type="button" onClick={openFull}>
          Open full map ⤢
        </button>
      </div>

      <div className="concept-map-scroll">
        <ConceptMapSvg {...state} onSelect={setSelected} zoom={1} markerId="inline" />
      </div>

      <ConceptMapDetail guide={guide} {...state} />

      <dialog
        className="buddy-dialog original-viewer-dialog concept-map-dialog"
        ref={dialogRef}
        aria-label={`Concept map: ${rootLabel}`}
        // React passes "close" on to outer elements: when the map is opened
        // from another window (the Dashboard's "Read full analysis"), closing
        // it must close only the map.
        onClose={(event) => {
          event.stopPropagation();
          setFullOpen(false);
        }}
        onCancel={(event) => event.stopPropagation()}
        onClick={closeOnBackdrop}
      >
        {fullOpen ? (
          <div className="original-viewer-window">
            <header className="original-viewer-window-header">
              <h2>Concept map · {rootLabel}</h2>
              <button
                className="buddy-dialog-close"
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Close"
              >
                ×
              </button>
            </header>
            <div className="concept-map-zoombar">
              <button type="button" onClick={() => step(-1)} aria-label="Zoom out" disabled={zoom <= zoomSteps[0]}>
                −
              </button>
              <span aria-live="polite">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Zoom in"
                disabled={zoom >= zoomSteps[zoomSteps.length - 1]}
              >
                +
              </button>
              <button type="button" className="concept-map-fit" onClick={fit}>
                Fit to window
              </button>
            </div>
            <div className="concept-map-full">
              <div className="concept-map-stage" ref={stageRef}>
                <ConceptMapSvg {...state} onSelect={setSelected} zoom={zoom} markerId="full" />
              </div>
              <ConceptMapDetail guide={guide} {...state} />
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
