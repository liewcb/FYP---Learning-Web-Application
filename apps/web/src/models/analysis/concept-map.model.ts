/**
 * Concept map for a study guide, drawn as a hierarchy like a hand-made
 * concept map: the material at the top, its study-guide sections below, and
 * each section's concepts stacked under it. Gemini's grounded relationships
 * are the labelled arrows between concepts.
 *
 * Nothing here is an image from Gemini: Gemini only returns the relationships
 * as text (with cited sentences), and this file works out where every box,
 * line and label goes. The layout is deterministic, so the same guide always
 * draws the same map, and boxes never overlap because each section has its
 * own column and concepts are stacked with fixed gaps.
 */

import type {
  ConceptRelation,
  StudyGuide,
  StudyGuideSource,
} from "@/models/analysis/content-analysis.model";

export interface ConceptNode {
  readonly id: string;
  readonly label: string;
  /** Index of the study-guide section, or null when it fits no section. */
  readonly sectionIndex: number | null;
  readonly definition: string | null;
  /** Number of relationships the concept takes part in. */
  readonly degree: number;
}

export interface ConceptEdge {
  readonly from: string;
  readonly to: string;
  readonly relation: string;
  readonly sources: readonly StudyGuideSource[];
}

export interface ConceptGraph {
  readonly nodes: readonly ConceptNode[];
  readonly edges: readonly ConceptEdge[];
}

const key = (term: string) => term.trim().toLocaleLowerCase();

function sectionFor(term: string, guide: StudyGuide): number | null {
  const id = key(term);
  const byTerm = guide.sections.findIndex((section) =>
    section.key_terms.some((keyTerm) => key(keyTerm) === id),
  );

  if (byTerm !== -1) {
    return byTerm;
  }

  const byText = guide.sections.findIndex((section) =>
    [section.title, section.summary, ...section.key_points.map((point) => point.text)]
      .join(" ")
      .toLocaleLowerCase()
      .includes(id),
  );

  return byText === -1 ? null : byText;
}

export function buildConceptGraph(guide: StudyGuide): ConceptGraph {
  const definitions = new Map(guide.glossary.map((entry) => [key(entry.term), entry.definition]));
  const labels = new Map<string, string>();
  const degrees = new Map<string, number>();
  const edges: ConceptEdge[] = [];

  for (const relation of guide.relations as readonly ConceptRelation[]) {
    const from = key(relation.source);
    const to = key(relation.target);

    if (!from || !to || from === to) continue;

    labels.set(from, labels.get(from) ?? relation.source);
    labels.set(to, labels.get(to) ?? relation.target);
    degrees.set(from, (degrees.get(from) ?? 0) + 1);
    degrees.set(to, (degrees.get(to) ?? 0) + 1);
    edges.push({ from, to, relation: relation.relation, sources: relation.sources });
  }

  const nodes = [...labels.entries()].map(([id, label]) => ({
    id,
    label,
    sectionIndex: sectionFor(label, guide),
    definition: definitions.get(id) ?? null,
    degree: degrees.get(id) ?? 0,
  }));

  return { nodes, edges };
}

/* ---------- Hierarchical layout ---------- */

export type MapBoxKind = "root" | "section" | "concept";

export interface MapBox {
  readonly id: string;
  readonly kind: MapBoxKind;
  readonly label: string;
  /** The label split into lines that fit the box. */
  readonly lines: readonly string[];
  readonly sectionIndex: number | null;
  readonly definition: string | null;
  /** Centre x, top y, width and height. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type MapLinkKind = "tree" | "chain" | "loop" | "cross";

export interface MapLink {
  readonly id: string;
  readonly kind: MapLinkKind;
  /** Box ids; tree links join the root, sections and first concepts. */
  readonly from: string;
  readonly to: string;
  readonly relation: string | null;
  readonly sources: readonly StudyGuideSource[];
  /** SVG path data. */
  readonly path: string;
  readonly labelX: number;
  readonly labelY: number;
  readonly labelAnchor: "start" | "middle";
}

export interface ConceptMapLayout {
  readonly width: number;
  readonly height: number;
  readonly boxes: readonly MapBox[];
  readonly links: readonly MapLink[];
  /** Section lanes behind each column, for the light background bands. */
  readonly lanes: readonly { readonly sectionIndex: number | null; readonly x: number; readonly width: number }[];
}

export const conceptMapSizes = {
  columnWidth: 196,
  columnGap: 56,
  margin: 20,
  conceptWidth: 164,
  sectionWidth: 180,
  rootWidth: 240,
  lineHeight: 15,
  /** Average width of one character at the 12px label size. */
  charWidth: 6.6,
  boxPadding: 9,
  conceptGap: 46,
  maxConceptsPerSection: 8,
} as const;

/** Word-wraps a label to the box width; at most three lines. */
export function wrapLabel(text: string, width: number): string[] {
  const maxChars = Math.max(8, Math.floor((width - 16) / conceptMapSizes.charWidth));
  const lines: string[] = [];
  let line = "";

  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;

    if (next.length <= maxChars) {
      line = next;
    } else {
      if (line) lines.push(line);
      line = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
    }
  }

  if (line) lines.push(line);

  return lines.length > 3 ? [...lines.slice(0, 2), `${lines[2].slice(0, maxChars - 1)}…`] : lines;
}

/**
 * Orders a column so linked concepts sit next to each other: start from a
 * concept nothing in the column points to, then place each concept it points
 * to straight after it (depth first). Neighbours get a short straight arrow;
 * only the remaining links need a curve.
 */
function orderColumn(ids: readonly string[], edges: readonly ConceptEdge[]): string[] {
  const inColumn = new Set(ids);
  const local = edges.filter((edge) => inColumn.has(edge.from) && inColumn.has(edge.to));
  const hasParent = new Set(local.map((edge) => edge.to));
  const ordered: string[] = [];
  const placed = new Set<string>();

  function visit(id: string) {
    if (placed.has(id)) return;

    placed.add(id);
    ordered.push(id);

    for (const edge of local) {
      if (edge.from === id) visit(edge.to);
    }
  }

  for (const id of ids) {
    if (!hasParent.has(id)) visit(id);
  }

  // Concepts that only sit in cycles.
  for (const id of ids) visit(id);

  return ordered;
}

function bezierPoint(
  p0: readonly [number, number],
  p1: readonly [number, number],
  p2: readonly [number, number],
  p3: readonly [number, number],
): [number, number] {
  return [
    0.125 * p0[0] + 0.375 * p1[0] + 0.375 * p2[0] + 0.125 * p3[0],
    0.125 * p0[1] + 0.375 * p1[1] + 0.375 * p2[1] + 0.125 * p3[1],
  ];
}

/**
 * Lays the map out in columns, one per study-guide section. Concepts are the
 * ones in the relationships plus each section's key terms (up to eight per
 * section). A concept that fits no section joins the section of the concept
 * it is linked to, or an "Other concepts" column.
 */
export function layoutConceptMap(guide: StudyGuide, rootLabel: string): ConceptMapLayout {
  const size = conceptMapSizes;
  const graph = buildConceptGraph(guide);
  const definitions = new Map(guide.glossary.map((entry) => [key(entry.term), entry.definition]));
  const concepts = new Map<string, { -readonly [K in keyof ConceptNode]: ConceptNode[K] }>(
    graph.nodes.map((node) => [node.id, { ...node }]),
  );

  // Section key terms that no relationship mentions still belong on the map.
  guide.sections.forEach((section, sectionIndex) => {
    for (const term of section.key_terms) {
      if (!concepts.has(key(term))) {
        concepts.set(key(term), {
          id: key(term),
          label: term,
          sectionIndex,
          definition: definitions.get(key(term)) ?? null,
          degree: 0,
        });
      }
    }
  });

  // Concepts without a section follow a linked concept that has one.
  for (const concept of concepts.values()) {
    if (concept.sectionIndex === null) {
      const neighbour = graph.edges
        .filter((edge) => edge.from === concept.id || edge.to === concept.id)
        .map((edge) => concepts.get(edge.from === concept.id ? edge.to : edge.from))
        .find((node) => node && node.sectionIndex !== null);

      concept.sectionIndex = neighbour?.sectionIndex ?? null;
    }
  }

  const columns: { sectionIndex: number | null; title: string; ids: string[] }[] = [];

  guide.sections.forEach((section, sectionIndex) => {
    const ids = [...concepts.values()]
      .filter((concept) => concept.sectionIndex === sectionIndex)
      .sort((a, b) => b.degree - a.degree)
      .slice(0, size.maxConceptsPerSection)
      .map((concept) => concept.id);

    columns.push({ sectionIndex, title: section.title, ids });
  });

  const others = [...concepts.values()]
    .filter((concept) => concept.sectionIndex === null && concept.degree > 0)
    .slice(0, size.maxConceptsPerSection)
    .map((concept) => concept.id);

  if (others.length > 0) {
    columns.push({ sectionIndex: null, title: "Other concepts", ids: others });
  }

  const shown = new Set(columns.flatMap((column) => column.ids));
  const edges = graph.edges.filter((edge) => shown.has(edge.from) && shown.has(edge.to));
  const contentWidth =
    columns.length * size.columnWidth + Math.max(0, columns.length - 1) * size.columnGap;
  const width = Math.max(contentWidth + size.margin * 2, size.rootWidth + size.margin * 2, 600);
  const left = (width - contentWidth) / 2;
  const boxes: MapBox[] = [];
  const boxById = new Map<string, MapBox>();
  const add = (box: MapBox) => {
    boxes.push(box);
    boxById.set(box.id, box);
  };
  const heightOf = (lines: readonly string[], extra = 0) =>
    lines.length * size.lineHeight + size.boxPadding * 2 + extra;

  const rootLines = wrapLabel(rootLabel, size.rootWidth);
  add({
    id: "root",
    kind: "root",
    label: rootLabel,
    lines: rootLines,
    sectionIndex: null,
    definition: null,
    x: width / 2,
    y: size.margin,
    width: size.rootWidth,
    height: heightOf(rootLines, 6),
  });

  const sectionTop = size.margin + heightOf(rootLines, 6) + 56;
  const lanes: { sectionIndex: number | null; x: number; width: number }[] = [];
  let bottom = sectionTop;

  columns.forEach((column, columnIndex) => {
    const centre = left + columnIndex * (size.columnWidth + size.columnGap) + size.columnWidth / 2;
    const sectionLines = wrapLabel(column.title, size.sectionWidth - 20);
    const sectionHeight = heightOf(sectionLines, 10);

    lanes.push({ sectionIndex: column.sectionIndex, x: centre - size.columnWidth / 2, width: size.columnWidth });
    add({
      id: `section:${columnIndex}`,
      kind: "section",
      label: column.title,
      lines: sectionLines,
      sectionIndex: column.sectionIndex,
      definition: null,
      x: centre,
      y: sectionTop,
      width: size.sectionWidth,
      height: sectionHeight,
    });

    let y = sectionTop + sectionHeight + 40;

    for (const id of orderColumn(column.ids, edges)) {
      const concept = concepts.get(id);

      if (!concept) continue;

      const lines = wrapLabel(concept.label, size.conceptWidth);
      const height = heightOf(lines);

      add({
        id,
        kind: "concept",
        label: concept.label,
        lines,
        sectionIndex: column.sectionIndex,
        definition: concept.definition,
        x: centre,
        y,
        width: size.conceptWidth,
        height,
      });
      y += height + size.conceptGap;
    }

    bottom = Math.max(bottom, y - size.conceptGap, sectionTop + sectionHeight);
  });

  const links: MapLink[] = [];
  const placedLabels: { x: number; y: number }[] = [];
  const placeLabel = (x: number, y: number): number => {
    let placed = y;

    for (let tries = 0; tries < 5; tries += 1) {
      if (!placedLabels.some((label) => Math.abs(label.x - x) < 70 && Math.abs(label.y - placed) < 13)) {
        break;
      }
      placed += 14;
    }

    placedLabels.push({ x, y: placed });
    return placed;
  };
  const root = boxById.get("root") as MapBox;

  // Root to each section, and each section to its first concept.
  columns.forEach((column, columnIndex) => {
    const section = boxById.get(`section:${columnIndex}`) as MapBox;
    const y1 = root.y + root.height;
    const y2 = section.y;
    const middle = (y1 + y2) / 2;

    links.push({
      id: `tree:root:${columnIndex}`,
      kind: "tree",
      from: "root",
      to: section.id,
      relation: null,
      sources: [],
      path: `M ${root.x} ${y1} C ${root.x} ${middle}, ${section.x} ${middle}, ${section.x} ${y2}`,
      labelX: 0,
      labelY: 0,
      labelAnchor: "middle",
    });

    const first = boxes.find((box) => box.kind === "concept" && column.ids.includes(box.id) && box.x === section.x);

    if (first) {
      links.push({
        id: `tree:${section.id}:${first.id}`,
        kind: "tree",
        from: section.id,
        to: first.id,
        relation: null,
        sources: [],
        path: `M ${section.x} ${section.y + section.height} L ${first.x} ${first.y}`,
        labelX: 0,
        labelY: 0,
        labelAnchor: "middle",
      });
    }
  });

  edges.forEach((edge, index) => {
    const from = boxById.get(edge.from);
    const to = boxById.get(edge.to);

    if (!from || !to) return;

    const base = { id: `rel:${index}`, from: edge.from, to: edge.to, relation: edge.relation, sources: edge.sources };
    const sameColumn = from.x === to.x;
    const fromBottom = from.y + from.height;
    const gap = to.y - fromBottom;

    if (sameColumn && gap > 0 && gap <= size.conceptGap) {
      // Neighbours in a column: a short straight arrow, label to the right.
      links.push({
        ...base,
        kind: "chain",
        path: `M ${from.x} ${fromBottom} L ${to.x} ${to.y}`,
        labelX: from.x + 7,
        labelY: placeLabel(from.x + 7, fromBottom + gap / 2 + 4),
        labelAnchor: "start",
      });
    } else if (sameColumn) {
      // Further apart (or upwards) in the same column: bend out to the right.
      const x = from.x + from.width / 2;
      const y1 = from.y + from.height / 2;
      const y2 = to.y + to.height / 2;
      const bulge = x + 38;
      const [lx, ly] = bezierPoint([x, y1], [bulge, y1], [bulge, y2], [x, y2]);

      links.push({
        ...base,
        kind: "loop",
        path: `M ${x} ${y1} C ${bulge} ${y1}, ${bulge} ${y2}, ${x + 2} ${y2}`,
        labelX: lx + 4,
        labelY: placeLabel(lx + 4, ly + 4),
        labelAnchor: "start",
      });
    } else {
      // Between sections: a curve from the facing sides of the two boxes.
      const rightwards = to.x > from.x;
      const x1 = from.x + (rightwards ? from.width / 2 : -from.width / 2);
      const x2 = to.x + (rightwards ? -to.width / 2 : to.width / 2);
      const y1 = from.y + from.height / 2;
      const y2 = to.y + to.height / 2;
      const middle = (x1 + x2) / 2;
      const [lx, ly] = bezierPoint([x1, y1], [middle, y1], [middle, y2], [x2, y2]);

      links.push({
        ...base,
        kind: "cross",
        path: `M ${x1} ${y1} C ${middle} ${y1}, ${middle} ${y2}, ${x2} ${y2}`,
        labelX: lx,
        labelY: placeLabel(lx, ly - 4),
        labelAnchor: "middle",
      });
    }
  });

  return { width, height: bottom + size.margin + 10, boxes, links, lanes };
}
