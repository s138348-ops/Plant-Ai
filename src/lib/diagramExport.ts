import { esc } from './format';
import { saveFile } from './storage';
import { SYMBOL_LABEL, symbolSvg } from '../ui/symbols';

export interface DNode { id: string; label: string; symbol: string; x: number; y: number; tag?: string }
export interface DEdge { id: string; from: string; to: string; label?: string; kind?: string; stream?: number }

const NODE_W = 130;
const NODE_H = 104;
const EDGE_COLOR: Record<string, string> = { material: '#1c2430', utility: '#0f5c8c', waste: '#b3362d', energy: '#c47a12', info: '#6b7686' };

/** Standalone SVG drawing of the diagram (used for SVG/PNG/PDF export and in reports). */
export function diagramSvg(nodes: DNode[], edges: DEdge[], title: string): { svg: string; width: number; height: number } {
  const minX = Math.min(...nodes.map((n) => n.x), 0) - 40;
  const minY = Math.min(...nodes.map((n) => n.y), 0) - 60;
  const maxX = Math.max(...nodes.map((n) => n.x + NODE_W), 400) + 40;
  const maxY = Math.max(...nodes.map((n) => n.y + NODE_H), 200) + 60;
  const W = maxX - minX;
  const H = maxY - minY;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const parts: string[] = [];
  parts.push(`<defs>${Object.entries(EDGE_COLOR).map(([k, c]) => `<marker id="ah-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${c}"/></marker>`).join('')}</defs>`);
  parts.push(`<rect x="${minX}" y="${minY}" width="${W}" height="${H}" fill="#ffffff"/>`);
  parts.push(`<text x="${minX + 16}" y="${minY + 26}" font-size="15" font-weight="600" fill="#1c2430" font-family="Arial, sans-serif">${esc(title)}</text>`);
  for (const e of edges) {
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    if (!a || !b) continue;
    const ax = a.x + NODE_W;
    const ay = a.y + 42;
    const bx = b.x;
    const by = b.y + 42;
    const back = bx < ax - 10;
    const mx = (ax + bx) / 2;
    const d = back ? `M${a.x + NODE_W / 2} ${a.y + NODE_H} V${Math.max(a.y, b.y) + NODE_H + 24} H${b.x + NODE_W / 2} V${b.y + NODE_H}` : `M${ax} ${ay} H${mx} V${by} H${bx}`;
    const c = EDGE_COLOR[e.kind ?? 'material'] ?? EDGE_COLOR.material;
    parts.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="1.6" ${e.kind === 'utility' ? 'stroke-dasharray="6 4"' : e.kind === 'info' ? 'stroke-dasharray="2 3"' : ''} marker-end="url(#ah-${e.kind ?? 'material'})"/>`);
    const lx = back ? (a.x + b.x + NODE_W) / 2 : mx;
    const ly = back ? Math.max(a.y, b.y) + NODE_H + 24 : (ay + by) / 2;
    if (e.stream) parts.push(`<g transform="translate(${lx} ${ly})"><path d="M0 -8 L9 0 L0 8 L-9 0 Z" fill="#ffffff" stroke="${c}" stroke-width="1.2"/><text y="3.5" font-size="9" font-weight="700" text-anchor="middle" fill="#1c2430" font-family="Arial, sans-serif">${e.stream}</text></g>`);
    if (e.label) parts.push(`<text x="${lx + 12}" y="${ly - 6}" font-size="10" fill="#4a5566" font-family="Arial, sans-serif">${esc(e.label)}</text>`);
  }
  for (const n of nodes) {
    parts.push(`<g transform="translate(${n.x} ${n.y})">${n.tag ? `<text x="${NODE_W / 2}" y="10" font-size="10.5" font-weight="700" text-anchor="middle" fill="#0b2236" font-family="Arial, sans-serif">${esc(n.tag)}</text>` : ''}<g transform="translate(${(NODE_W - 78) / 2} 14) scale(1.3)">${symbolSvg(n.symbol, '#1c2430', '#ffffff')}</g><text x="${NODE_W / 2}" y="${NODE_H - 22}" font-size="10.5" text-anchor="middle" fill="#1c2430" font-family="Arial, sans-serif">${wrap(n.label)
      .map((l, k) => `<tspan x="${NODE_W / 2}" dy="${k ? 12 : 0}">${esc(l)}</tspan>`)
      .join('')}</text></g>`);
  }
  // legend
  const ly = maxY - 22;
  let lx = minX + 16;
  for (const [k, c] of Object.entries(EDGE_COLOR)) {
    parts.push(`<line x1="${lx}" y1="${ly}" x2="${lx + 24}" y2="${ly}" stroke="${c}" stroke-width="2" ${k === 'utility' ? 'stroke-dasharray="6 4"' : k === 'info' ? 'stroke-dasharray="2 3"' : ''}/><text x="${lx + 30}" y="${ly + 4}" font-size="10" fill="#4a5566" font-family="Arial, sans-serif">${k}</text>`);
    lx += 100;
  }
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`, width: W, height: H };
}

function wrap(s: string, n = 20): string[] {
  const words = s.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > n && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

export async function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error('SVG render failed'));
    img.src = url;
  });
  const c = document.createElement('canvas');
  c.width = Math.round(width * scale);
  c.height = Math.round(height * scale);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));
}

export async function blobToDataUrl(b: Blob): Promise<string> {
  return await new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.readAsDataURL(b);
  });
}

/** draw.io (diagrams.net) uncompressed XML – opens directly in diagrams.net (File › Import / Open). */
export function drawioXml(nodes: DNode[], edges: DEdge[], title: string): string {
  const cells: string[] = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>'];
  for (const n of nodes) {
    const svgData = btoa(unescape(encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 44">${symbolSvg(n.symbol, '#1c2430')}</svg>`)));
    const style = `shape=image;image=data:image/svg+xml,${svgData};verticalLabelPosition=bottom;verticalAlign=top;labelBackgroundColor=#ffffff;html=1;`;
    cells.push(`<mxCell id="${esc(n.id)}" value="${esc(n.label)}" style="${esc(style)}" vertex="1" parent="1"><mxGeometry x="${Math.round(n.x)}" y="${Math.round(n.y)}" width="72" height="53" as="geometry"/></mxCell>`);
  }
  for (const e of edges) {
    const c = EDGE_COLOR[e.kind ?? 'material'] ?? EDGE_COLOR.material;
    const dash = e.kind === 'utility' || e.kind === 'info' ? 'dashed=1;' : '';
    cells.push(`<mxCell id="${esc(e.id)}" value="${esc(e.label ?? '')}" style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;strokeColor=${c};${dash}endArrow=block;endFill=1;" edge="1" parent="1" source="${esc(e.from)}" target="${esc(e.to)}"><mxGeometry relative="1" as="geometry"/></mxCell>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="Oman Project Feasibility Calculator"><diagram name="${esc(title)}"><mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" page="1" pageScale="1" pageWidth="1654" pageHeight="1169"><root>${cells.join('')}</root></mxGraphModel></diagram></mxfile>`;
}

export async function exportDiagram(kind: 'svg' | 'png' | 'pdf' | 'drawio', nodes: DNode[], edges: DEdge[], title: string, base: string) {
  const d = diagramSvg(nodes, edges, title);
  if (kind === 'svg') return saveFile(`${base}.svg`, new Blob([d.svg], { type: 'image/svg+xml' }));
  if (kind === 'drawio') {
    // In the Artifact viewer the file may arrive as .drawio.txt (extension allowlist); diagrams.net opens it via
    // File › Import from › Device, or rename it to .drawio.
    return saveFile(`${base}.drawio`, new Blob([drawioXml(nodes, edges, title)], { type: 'application/xml' }));
  }
  const png = await svgToPng(d.svg, d.width, d.height, 2);
  if (kind === 'png') return saveFile(`${base}.png`, png);
  const { jsPDF } = await import('jspdf');
  const landscape = d.width > d.height;
  const pdf = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a3' });
  const pw = pdf.internal.pageSize.getWidth() - 48;
  const ph = pdf.internal.pageSize.getHeight() - 70;
  const s = Math.min(pw / d.width, ph / d.height);
  pdf.setFontSize(9);
  pdf.text('Preliminary conceptual diagram – not for construction. Symbols simplified after ISO 10628.', 24, pdf.internal.pageSize.getHeight() - 20);
  pdf.addImage(await blobToDataUrl(png), 'PNG', 24, 24, d.width * s, d.height * s);
  return saveFile(`${base}.pdf`, pdf.output('blob'));
}

export { SYMBOL_LABEL, NODE_W, NODE_H };
