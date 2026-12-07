import { useRef, useState } from 'react';
import { areaEstimate, blockLayout, type Block } from '../engine/engineering';
import { svgToPng } from '../lib/diagramExport';
import { esc, full, omr, pct } from '../lib/format';
import { saveFile } from '../lib/storage';
import { useProject } from '../state';
import { Calc, Kpi, PageHead, Panel, ProvBadge } from '../ui/components';

const ink = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? '#1c2430' : '#ffffff';
};

export function layoutSvg(blocks: Block[], width: number, height: number, title: string): string {
  const pad = 30;
  const s = 700 / width;
  const W = width * s + pad * 2;
  const H = height * s + pad * 2 + 30;
  const parts = blocks.map((b) => {
    const fs = Math.max(7, Math.min(12, (b.w * s) / 12));
    return `<g><rect x="${pad + b.x * s}" y="${pad + 30 + b.y * s}" width="${b.w * s}" height="${b.h * s}" fill="${b.color}" stroke="#ffffff" stroke-width="2"/>${b.w * s > 40 && b.h * s > 22 ? `<text x="${pad + (b.x + b.w / 2) * s}" y="${pad + 30 + (b.y + b.h / 2) * s}" font-size="${fs}" text-anchor="middle" fill="${ink(b.color)}" font-family="Arial">${esc(b.label.slice(0, 28))}</text><text x="${pad + (b.x + b.w / 2) * s}" y="${pad + 30 + (b.y + b.h / 2) * s + fs + 2}" font-size="${fs - 1}" text-anchor="middle" fill="${ink(b.color)}" font-family="Arial">${full(b.area)} m²</text>` : ''}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fff"/><text x="${pad}" y="${pad + 4}" font-size="14" font-weight="600" font-family="Arial" fill="#1c2430">${esc(title)}</text><rect x="${pad}" y="${pad + 30}" width="${width * s}" height="${height * s}" fill="none" stroke="#1c2430" stroke-width="1.5"/>${parts.join('')}<text x="${pad}" y="${H - 8}" font-size="10" font-family="Arial" fill="#4a5566">Plot ≈ ${width.toFixed(0)} m × ${height.toFixed(0)} m. Conceptual block layout – not to final scale; spacing per HAZID/fire code to be confirmed.</text></svg>`;
}

export default function Layout() {
  const { spec, analysis, update } = useProject();
  const i = analysis.result.inputs;
  const tpl = analysis.built.template;
  const area = areaEstimate(i, tpl);
  const base = blockLayout(area.items);
  const [drag, setDrag] = useState<{ key: string; dx: number; dy: number } | null>(null);
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>(spec.layoutEdit ?? {});
  const svgRef = useRef<SVGSVGElement>(null);
  const blocks = base.blocks.map((b) => (pos[b.key] ? { ...b, ...pos[b.key] } : b));
  const VBW = base.width;
  const VBH = base.height;

  const pt = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * VBW, y: ((e.clientY - r.top) / r.height) * VBH };
  };
  const exportAs = async (k: 'svg' | 'png') => {
    const svg = layoutSvg(blocks, base.width, base.height, `Plant layout: ${spec.name}`);
    const name = `${spec.name.replace(/[^\w-]+/g, '_')}_layout`;
    if (k === 'svg') await saveFile(`${name}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
    else {
      const m = svg.match(/width="([\d.]+)" height="([\d.]+)"/)!;
      await saveFile(`${name}.png`, await svgToPng(svg, Number(m[1]), Number(m[2])));
    }
  };

  return (
    <div className="page">
      <PageHead
        title="Plant layout & area"
        desc="Conceptual site plan from functional area allocation. Drag blocks to explore arrangements (positions are saved with the project)."
        actions={
          <>
            <button className="btn sm" onClick={() => exportAs('svg')}>SVG</button>
            <button className="btn sm" onClick={() => exportAs('png')}>PNG</button>
            <button className="btn sm ghost" onClick={() => { setPos({}); update((s) => ({ ...s, layoutEdit: undefined })); }}>Reset</button>
          </>
        }
      />
      <div className="kpis">
        <Kpi label="Total plot area" value={`${full(area.total)} m²`} sub={`${area.hectares.toFixed(2)} ha`} prov={analysis.built.prov.landArea} />
        <Kpi label="Built-up share" value={pct(area.builtUpShare, 0)} sub="excl. roads, buffers, expansion" />
        <Kpi label="Plot dimensions" value={`${base.width.toFixed(0)} × ${base.height.toFixed(0)} m`} sub="aspect 1.5 : 1" />
        <Kpi label="Annual land lease" value={omr(area.total * i.landRentPerM2)} sub={`${i.landRentPerM2} OMR/m²/yr`} prov={analysis.built.prov.landRentPerM2} />
      </div>
      <div className="grid g-21">
        <Panel title="Block layout">
          <svg
            ref={svgRef}
            className="layout-svg"
            viewBox={`0 0 ${VBW} ${VBH}`}
            onPointerMove={(e) => {
              if (!drag) return;
              const p = pt(e);
              setPos((o) => ({ ...o, [drag.key]: { x: Math.max(0, Math.min(VBW - 1, p.x - drag.dx)), y: Math.max(0, Math.min(VBH - 1, p.y - drag.dy)) } }));
            }}
            onPointerUp={() => {
              if (drag) update((s) => ({ ...s, layoutEdit: pos }));
              setDrag(null);
            }}
            onPointerLeave={() => setDrag(null)}
            role="img"
            aria-label="Conceptual plant layout"
          >
            {blocks.map((b) => {
              const fs = Math.min(b.w / 9, b.h / 3, VBW / 45);
              return (
                <g
                  key={b.key}
                  style={{ cursor: 'move' }}
                  onPointerDown={(e) => {
                    (e.target as Element).setPointerCapture?.(e.pointerId);
                    const p = pt(e);
                    setDrag({ key: b.key, dx: p.x - b.x, dy: p.y - b.y });
                  }}
                >
                  <title>{`${b.label}: ${full(b.area)} m²`}</title>
                  <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={b.color} stroke="var(--panel)" strokeWidth={VBW / 400} opacity={drag?.key === b.key ? 0.8 : 1} />
                  {fs > VBW / 140 && (
                    <text x={b.x + b.w / 2} y={b.y + b.h / 2} fontSize={fs} textAnchor="middle" dominantBaseline="middle" fill={ink(b.color)} pointerEvents="none">
                      {b.label.length > 24 ? b.label.slice(0, 22) + '…' : b.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <div className="tiny muted" style={{ marginTop: 6 }}>Scale: plot ≈ {base.width.toFixed(0)} m wide. Blocks may overlap after dragging; this is a planning sketch.</div>
        </Panel>
        <Panel title="Area breakdown" flush>
          <table className="t compact">
            <thead>
              <tr>
                <th>Area</th>
                <th className="num">m²</th>
                <th className="num">%</th>
              </tr>
            </thead>
            <tbody>
              {area.items.map((x) => (
                <tr key={x.key}>
                  <td>
                    <span className="swatch" style={{ background: x.color }} /> {x.label}
                  </td>
                  <td className="num">{full(x.area)}</td>
                  <td className="num">{pct(x.area / area.total, 0)}</td>
                </tr>
              ))}
              <tr className="total">
                <td>Total</td>
                <td className="num">{full(area.total)}</td>
                <td className="num">100%</td>
              </tr>
            </tbody>
          </table>
        </Panel>
      </div>
      <Calc title="Basis and method">
        <p>{area.basis}</p>
        <p>
          Plot area = A_ref × (Q / Q_ref)^{tpl.landScaleExponent} with A_ref = {full(tpl.landAreaRef)} m² at {full(tpl.capacityRef)} {i.unit}/yr. Land class: {tpl.landClass}. Data class <ProvBadge prov={analysis.built.prov.landArea} />.
        </p>
      </Calc>
    </div>
  );
}
