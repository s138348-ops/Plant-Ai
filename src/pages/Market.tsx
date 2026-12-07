import { useState } from 'react';
import { AI_RULES } from '../ai/agents';
import { ask } from '../ai/client';
import { omr, pct, price } from '../lib/format';
import { useProject } from '../state';
import { ResearchBox } from '../ui/ResearchBox';
import CommodityPrices from '../ui/CommodityPrices';
import { Kpi, Note, PageHead, Panel, ProvBadge, Spinner } from '../ui/components';

export default function Market() {
  const { analysis, spec, ai } = useProject();
  const tpl = analysis.built.template;
  const i = analysis.result.inputs;
  const k = analysis.result.kpis;
  const [aiText, setAiText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [lo, hi] = tpl.priceRange;
  const scaleMax = Math.max(hi, i.price, k.msp ?? 0) * 1.1;
  const pos = (v: number) => `${Math.max(0, Math.min(100, (v / scaleMax) * 100))}%`;

  const study = async () => {
    setBusy(true);
    setErr('');
    try {
      const out = await ask(
        `Write a concise preliminary market assessment for this project in Oman: demand drivers in Oman and the GCC, main competitors or substitutes (types, not invented company figures), target customers, distribution channels, import/export position, seasonality, price outlook and key market risks. Flag clearly anything that needs primary market research. Do not invent statistics or sources; if you mention a figure, say it is approximate and from general knowledge.
Project: ${spec.name}. Product: ${i.productName} (${i.unit}). Capacity ${i.capacity.toFixed(0)} ${i.unit}/yr. Assumed price ${i.price} OMR/${i.unit} (${tpl.priceKind}). Location ${analysis.built.location.name}. Idea: ${spec.idea}`,
        { system: AI_RULES, onText: setAiText },
      );
      setAiText(out);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const notes = tpl.marketNotes;
  return (
    <div className="page">
      <PageHead title="Market analysis" desc="Demand, competition, pricing and market risk. Price and saleable share are the most influential assumptions; replace them with offtake quotes or market studies whenever possible." />
      <div className="kpis">
        <Kpi label="Assumed price" value={`${price(i.price)}`} sub={`OMR/${i.unit} · ${tpl.priceKind}`} prov={analysis.built.prov.price} />
        <Kpi label="Minimum selling price" value={k.msp === null ? '—' : price(k.msp)} sub="NPV = 0" tone={k.msp !== null && k.msp <= i.price ? 'good' : 'bad'} />
        <Kpi label="Saleable share" value={pct(i.salesFraction, 0)} sub="of production" prov={analysis.built.prov.salesFraction} />
        <Kpi label="Annual sales volume" value={omr(i.capacity * i.utilisation * i.salesFraction)} sub={`${i.unit}/yr at steady state`} />
        <Kpi label="Annual revenue" value={omr(k.revenue)} sub="OMR/yr" />
        <Kpi label="Market served" value={tpl.market} sub={tpl.market === 'export' ? `via ${analysis.built.location.port}` : 'Oman'} />
      </div>
      <Panel title="Price position" sub={`Archetype price range ${price(lo)}–${price(hi)} OMR/${i.unit}. Basis: ${tpl.priceBasis}`}>
        <div style={{ position: 'relative', height: 64, margin: '8px 6px' }}>
          <div style={{ position: 'absolute', top: 26, left: 0, right: 0, height: 6, background: 'var(--panel-2)', borderRadius: 3 }} />
          <div style={{ position: 'absolute', top: 24, left: pos(lo), width: `calc(${pos(hi)} - ${pos(lo)})`, height: 10, background: 'var(--accent-2)', border: '1px solid var(--accent)', borderRadius: 4 }} title="Market price range" />
          <Marker at={pos(i.price)} label={`Assumed ${price(i.price)}`} color="var(--chart-1)" top />
          {k.msp !== null && <Marker at={pos(k.msp)} label={`MSP ${price(k.msp)}`} color="var(--chart-5)" />}
        </div>
        <div className="legend">
          <span>
            <i style={{ background: 'var(--accent)' }} /> market range
          </span>
          <span>
            <i style={{ background: 'var(--chart-1)' }} /> assumed price
          </span>
          <span>
            <i style={{ background: 'var(--chart-5)' }} /> minimum selling price
          </span>
        </div>
      </Panel>
      <CommodityPrices />
      <div className="grid g2">
        <Panel title="Market profile (archetype notes)" sub="Engineering/market estimates – verify with primary research">
          <table className="t compact">
            <tbody>
              {(
                [
                  ['Demand', notes.demand],
                  ['Competitors / substitutes', notes.competitors],
                  ['Target customers', notes.customers],
                  ['Distribution channels', notes.channels],
                  ['Import / export', notes.importExport],
                  ['Seasonality', notes.seasonality],
                  ['Market risks', notes.risks],
                ] as const
              ).map(([a, b]) => (
                <tr key={a}>
                  <td style={{ width: 170 }}>
                    <b>{a}</b>
                  </td>
                  <td className="small">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel
          title="AI market assessment"
          actions={
            <button className="btn sm" disabled={busy || ai?.mode === 'offline'} onClick={study} title={ai?.detail}>
              {busy ? <Spinner /> : null} Generate
            </button>
          }
        >
          {err && <Note tone="bad">{err}</Note>}
          {aiText ? (
            <div className="stack">
              <span className="badge ai">AI-generated – based on model knowledge{ai?.mode === 'artifact' ? ' (no web access in this mode)' : ''}, not verified research</span>
              <div className="small" style={{ whiteSpace: 'pre-wrap' }}>
                {aiText}
              </div>
            </div>
          ) : (
            <div className="small muted">{ai?.mode === 'offline' ? ai.detail : busy ? 'Thinking…' : 'Generate a qualitative market assessment for this project.'}</div>
          )}
        </Panel>
      </div>
      <ResearchBox
        title="Live price research"
        defaultQuery={`Current ${i.productName} price (${tpl.priceKind}) in Oman or GCC, per ${i.unit}`}
        context={`${spec.name}; product ${i.productName}; unit ${i.unit}; current assumption ${i.price} OMR/${i.unit}`}
        targetKey="price"
        targetLabel={`Selling price (OMR/${i.unit})`}
      />
      <div className="small">
        Price data class: <ProvBadge prov={analysis.built.prov.price} />
      </div>
    </div>
  );
}

function Marker({ at, label, color, top }: { at: string; label: string; color: string; top?: boolean }) {
  return (
    <div style={{ position: 'absolute', left: at, top: 0, bottom: 0, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: top ? 'flex-start' : 'flex-end' }}>
      {top && <span className="tiny" style={{ whiteSpace: 'nowrap' }}>{label}</span>}
      <span style={{ width: 3, height: 24, background: color, borderRadius: 2, marginTop: top ? 0 : 'auto' }} />
      {!top && <span className="tiny" style={{ whiteSpace: 'nowrap' }}>{label}</span>}
    </div>
  );
}
