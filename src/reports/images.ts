// Static chart/diagram images (light theme, print colours) for PDF and Word reports.
import type { ProjectSpec } from '../engine/builder';
import type { FullAnalysis } from '../engine/engineering';
import { diagramSvg, svgToPng } from '../lib/diagramExport';
import { esc, omr } from '../lib/format';
import { currentDiagram } from '../lib/diagram';

const BLUE = '#0f5c8c';
const RED = '#b3362d';
const AMBER = '#c47a12';
const INK = '#1c2430';
const GRID = '#e6e9ee';

export function cashflowSvg(a: FullAnalysis): { svg: string; width: number; height: number } {
  const rows = a.result.rows;
  const W = 760;
  const H = 300;
  const L = 70;
  const B = 30;
  const T = 20;
  const vals = rows.flatMap((r) => [r.fcffUnlevered, r.cumulativeFcff]);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(0, ...vals);
  const y = (v: number) => T + ((hi - v) / (hi - lo || 1)) * (H - T - B);
  const bw = (W - L - 20) / rows.length;
  const parts: string[] = [`<rect width="${W}" height="${H}" fill="#fff"/>`];
  for (let g = 0; g <= 4; g++) {
    const v = lo + ((hi - lo) * g) / 4;
    parts.push(`<line x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="${GRID}"/><text x="${L - 6}" y="${y(v) + 4}" font-size="10" text-anchor="end" fill="${INK}" font-family="Arial">${esc(omr(v))}</text>`);
  }
  parts.push(`<line x1="${L}" x2="${W - 10}" y1="${y(0)}" y2="${y(0)}" stroke="#9aa3ae"/>`);
  rows.forEach((r, k) => {
    const x = L + k * bw + bw * 0.15;
    const v = r.fcffUnlevered;
    parts.push(`<rect x="${x}" y="${Math.min(y(v), y(0))}" width="${bw * 0.7}" height="${Math.max(1, Math.abs(y(v) - y(0)))}" fill="${v >= 0 ? BLUE : RED}" rx="2"/>`);
    if (k % Math.ceil(rows.length / 14) === 0) parts.push(`<text x="${x + bw * 0.35}" y="${H - 12}" font-size="10" text-anchor="middle" fill="${INK}" font-family="Arial">${r.year}</text>`);
  });
  parts.push(`<polyline fill="none" stroke="${AMBER}" stroke-width="2" points="${rows.map((r, k) => `${L + k * bw + bw / 2},${y(r.cumulativeFcff)}`).join(' ')}"/>`);
  parts.push(`<rect x="${L + 10}" y="4" width="10" height="10" fill="${BLUE}"/><text x="${L + 24}" y="13" font-size="10.5" font-family="Arial" fill="${INK}">Annual project cash flow (OMR)</text><line x1="${L + 220}" x2="${L + 240}" y1="9" y2="9" stroke="${AMBER}" stroke-width="2"/><text x="${L + 246}" y="13" font-size="10.5" font-family="Arial" fill="${INK}">Cumulative</text>`);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('')}</svg>`, width: W, height: H };
}

export function tornadoSvg(a: FullAnalysis): { svg: string; width: number; height: number } {
  const bars = a.tor.bars.slice(0, 9);
  const base = a.tor.base;
  const W = 760;
  const L = 220;
  const R = 80;
  const rowH = 26;
  const H = bars.length * rowH + 50;
  const lo = Math.min(base, ...bars.map((b) => Math.min(b.npvLow, b.npvHigh)));
  const hi = Math.max(base, ...bars.map((b) => Math.max(b.npvLow, b.npvHigh)));
  const x = (v: number) => L + ((v - lo) / (hi - lo || 1)) * (W - L - R);
  const parts: string[] = [`<rect width="${W}" height="${H}" fill="#fff"/>`];
  bars.forEach((b, k) => {
    const yy = 14 + k * rowH;
    parts.push(`<text x="${L - 8}" y="${yy + 14}" font-size="11" text-anchor="end" font-family="Arial" fill="${INK}">${esc(b.label)}</text>`);
    for (const [v, c] of [[b.npvLow, RED], [b.npvHigh, BLUE]] as const) parts.push(`<rect x="${Math.min(x(base), x(v))}" y="${yy + 2}" width="${Math.max(1, Math.abs(x(v) - x(base)))}" height="${rowH - 8}" fill="${c}" rx="2"/>`);
    parts.push(`<text x="${W - R + 6}" y="${yy + 14}" font-size="10" font-family="Arial" fill="${INK}">${esc(omr(b.swing))}</text>`);
  });
  parts.push(`<line x1="${x(base)}" x2="${x(base)}" y1="8" y2="${H - 30}" stroke="${INK}" stroke-dasharray="3 3"/><text x="${x(base)}" y="${H - 14}" font-size="10.5" text-anchor="middle" font-family="Arial" fill="${INK}">Base NPV ${esc(omr(base))} OMR  (red = low end of range, blue = high end)</text>`);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('')}</svg>`, width: W, height: H };
}

export async function reportImages(spec: ProjectSpec, a: FullAnalysis): Promise<Record<'pfd' | 'cashflow' | 'tornado', { png: Blob; width: number; height: number }>> {
  const d = currentDiagram(spec, a.built.template);
  const p = diagramSvg(d.nodes, d.edges, `${a.built.template.pfd.diagramType}: ${spec.name}`);
  const c = cashflowSvg(a);
  const t = tornadoSvg(a);
  const [pp, cc, tt] = await Promise.all([svgToPng(p.svg, p.width, p.height, 2), svgToPng(c.svg, c.width, c.height, 2), svgToPng(t.svg, t.width, t.height, 2)]);
  return { pfd: { png: pp, width: p.width, height: p.height }, cashflow: { png: cc, width: c.width, height: c.height }, tornado: { png: tt, width: t.width, height: t.height } };
}
