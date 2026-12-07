import type { Template } from '../data/templates';
import type { DEdge, DNode } from './diagramExport';

export function defaultDiagram(t: Template): { nodes: DNode[]; edges: DEdge[] } {
  return {
    nodes: t.pfd.nodes.map((n) => ({ id: n.id, label: n.label, symbol: n.symbol, tag: n.equipment, x: n.col * 160, y: n.row * 150 })),
    edges: t.pfd.edges.map((e, k) => ({ id: `e${k}`, from: e.from, to: e.to, label: e.label, kind: e.kind ?? 'material', stream: k + 1 })),
  };
}

export function currentDiagram(spec: { pfdEdit?: { nodes: DNode[]; edges: DEdge[] } }, t: Template) {
  if (!spec.pfdEdit) return defaultDiagram(t);
  // Older saved edits have no equipment tags or stream numbers: fill them in from the archetype.
  const tags = new Map(t.pfd.nodes.map((n) => [n.id, n.equipment]));
  return {
    nodes: spec.pfdEdit.nodes.map((n) => ({ ...n, tag: n.tag ?? tags.get(n.id) })),
    edges: spec.pfdEdit.edges.map((e, k) => ({ ...e, stream: e.stream ?? k + 1 })),
  };
}
