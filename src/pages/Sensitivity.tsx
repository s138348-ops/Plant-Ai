import { useMemo, useState } from 'react';
import { generateScenarios } from '../ai/agents';
import { DRIVERS, SCENARIOS, npvThreshold, scenarios, spider, type ScenarioDef } from '../engine/analysis';
import { omr, pct, yrs } from '../lib/format';
import { t } from '../lib/i18n';
import { useProject } from '../state';
import { GroupBarChart, HistogramChart, SpiderChart, TornadoChart } from '../ui/charts';
import { Calc, Kpi, Note, PageHead, Panel, Spinner, Tabs } from '../ui/components';

// Likelihood (1–5) that a driver moves to its adverse bound during the project – analyst judgement, stated openly.
const LIKELIHOOD: Record<string, { l: number; why: string }> = {
  price: { l: 4, why: 'Commodity/product prices fluctuate yearly' },
  rm: { l: 4, why: 'Imported inputs exposed to freight and FX' },
  capex: { l: 4, why: 'Class 4 estimate; overruns common' },
  electricity: { l: 3, why: 'CRT re-set annually by APSR' },
  gas: { l: 3, why: 'No public tariff; negotiated' },
  water: { l: 2, why: 'Regulated tariff' },
  labour: { l: 3, why: 'Omanisation and wage drift' },
  utilisation: { l: 3, why: 'Ramp-up and reliability' },
  demand: { l: 3, why: 'Market share uncertain' },
  discount: { l: 2, why: 'Interest-rate environment' },
  inflation: { l: 3, why: 'CBO projects 2.6% for 2026' },
  delay: { l: 3, why: 'Permitting/EPC schedule' },
};

export default function Sensitivity() {
  const { analysis, ai, mcRuns, setMcRuns } = useProject();
  const { tor, mc, result } = analysis;
  const i = result.inputs;
  const [tab, setTab] = useState<'tornado' | 'spider' | 'scen' | 'mc' | 'risk'>('tornado');
  const [defs, setDefs] = useState<ScenarioDef[]>(SCENARIOS);
  const [rationale, setRationale] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const sp = useMemo(() => spider(i), [i]);
  const scen = useMemo(() => scenarios(i, defs), [i, defs]);
  const thresholds = useMemo(() => ['price', 'rm', 'capex', 'utilisation', 'electricity'].map((k) => ({ key: k, label: DRIVERS.find((d) => d.key === k)!.label, rel: npvThreshold(i, k) })), [i]);

  const aiScen = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await generateScenarios(analysis);
      setDefs(r.defs);
      setRationale(r.rationale);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const base = Math.abs(tor.base) || 1;
  const risks = tor.bars.map((b) => {
    const adverse = Math.min(b.npvLow, b.npvHigh) - tor.base;
    const impact = Math.max(1, Math.min(5, Math.ceil((Math.abs(adverse) / base) * 5)));
    const L = LIKELIHOOD[b.key] ?? { l: 3, why: '' };
    return { ...b, impact, likelihood: L.l, why: L.why, adverse };
  });

  return (
    <div className="page">
      <PageHead title="Sensitivity & risk" desc="One-at-a-time sensitivity (tornado, spider), scenario analysis, Monte Carlo simulation and a risk matrix. Every range is stated with its justification; change them in the scenario editor." />
      <div className="kpis">
        <Kpi label="P(NPV > 0)" value={pct(mc.probPositive, 0)} sub={`${mc.n} Monte Carlo runs`} tone={mc.probPositive >= 0.7 ? 'good' : 'bad'} />
        <Kpi label="NPV P10 / P50 / P90" value={omr(mc.p50)} sub={`${omr(mc.p10)} / ${omr(mc.p90)}`} />
        <Kpi label="Most sensitive driver" value={tor.bars[0]?.label ?? '—'} sub={`swing ${omr(tor.bars[0]?.swing)}`} />
        {thresholds.slice(0, 3).map((x) => (
          <Kpi key={x.key} label={`NPV = 0 at ${x.label.toLowerCase()}`} value={x.rel === null ? 'no crossing' : `${x.rel >= 0 ? '+' : ''}${(x.rel * 100).toFixed(0)}%`} sub="change from base" />
        ))}
      </div>
      <Panel flush>
        <Tabs value={tab} onChange={setTab} options={[{ v: 'tornado', label: 'Tornado' }, { v: 'spider', label: 'Spider' }, { v: 'scen', label: t('Scenarios') }, { v: 'mc', label: 'Monte Carlo' }, { v: 'risk', label: 'Risk matrix' }]} />
        <div className="panel-body">
          {tab === 'tornado' && (
            <div className="stack">
              <TornadoChart base={tor.base} bars={tor.bars} />
              <div className="legend"><span><i style={{ background: 'var(--chart-5)' }} /> low end of range</span><span><i style={{ background: 'var(--chart-1)' }} /> high end of range</span></div>
              <div className="table-wrap">
                <table className="t compact">
                  <thead><tr><th>Driver</th><th className="num">Range</th><th className="num">NPV low</th><th className="num">NPV high</th><th>Justification of range</th></tr></thead>
                  <tbody>{tor.bars.map((b) => <tr key={b.key}><td>{b.label}</td><td className="num">{fmtR(b.low)} / {fmtR(b.high)}</td><td className="num">{omr(b.npvLow)}</td><td className="num">{omr(b.npvHigh)}</td><td className="small">{b.basis}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
          )}
          {tab === 'spider' && <SpiderChart data={sp} series={['price', 'rm', 'capex', 'electricity', 'utilisation', 'labour'].filter((k) => k in (sp[0] ?? {})).map((k) => ({ key: k, label: DRIVERS.find((d) => d.key === k)!.label }))} height={340} />}
          {tab === 'scen' && (
            <div className="stack">
              <div className="row">
                <button className="btn sm" disabled={busy || ai?.mode === 'offline'} onClick={aiScen} title={ai?.detail}>{busy ? <Spinner /> : null} AI: generate project-specific scenarios</button>
                <button className="btn sm ghost" onClick={() => { setDefs(SCENARIOS); setRationale(''); }}>Reset to standard scenarios</button>
              </div>
              {err && <Note tone="bad">{err}</Note>}
              {rationale && <Note><span className="badge ai">AI</span> {rationale}</Note>}
              <GroupBarChart data={scen.map((s) => ({ name: s.def.label, npv: s.result.kpis.npv }))} series={[{ key: 'npv', label: 'NPV' }]} height={220} />
              <div className="table-wrap">
                <table className="t compact">
                  <thead><tr><th>Driver (relative change)</th>{defs.map((d) => <th key={d.key} className="num">{d.label}</th>)}</tr></thead>
                  <tbody>
                    {DRIVERS.filter((d) => defs.some((s) => d.key in s.changes)).map((d) => (
                      <tr key={d.key}>
                        <td>{d.label}</td>
                        {defs.map((s, si) => (
                          <td key={s.key} className="num">
                            {s.key === 'base' ? '—' : (
                              <input type="number" step={5} style={{ width: 70 }} value={Math.round((s.changes[d.key] ?? 0) * 100)} onChange={(e) => setDefs((ds) => ds.map((x, xi) => (xi === si ? { ...x, changes: { ...x.changes, [d.key]: Number(e.target.value) / 100 } } : x)))} />
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {(['npv', 'irr', 'paybackSimple', 'msp'] as const).map((m) => (
                      <tr key={m} className="sub">
                        <td>{m === 'npv' ? 'NPV (OMR)' : m === 'irr' ? 'IRR' : m === 'msp' ? 'MSP' : 'Payback'}</td>
                        {scen.map((s) => <td key={s.def.key} className="num">{m === 'npv' ? omr(s.result.kpis.npv) : m === 'irr' ? pct(s.result.kpis.irr) : m === 'msp' ? (s.result.kpis.msp?.toFixed(3) ?? '—') : yrs(s.result.kpis.paybackSimple)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="tiny muted">Values in %. Scenario edits here are for exploration and are not saved to the project.</div>
            </div>
          )}
          {tab === 'mc' && (
            <div className="stack">
              <HistogramChart bins={mc.histogram} />
              <div className="row small">
                Runs:
                {[300, 600, 1000, 2000].map((n) => <button key={n} className={`btn sm ${mcRuns === n ? 'primary' : ''}`} onClick={() => setMcRuns(n)}>{n}</button>)}
                <span className="muted">Seed 20261208 (reproducible). Mean NPV {omr(mc.mean)}.</span>
              </div>
              <Calc title="Method">
                <p className="small">Each driver (price, raw materials, capex, utilities, labour, utilisation, demand) is sampled independently from a triangular distribution (low bound, 0, high bound) using the tornado ranges; the full cash-flow model is re-run for every sample. Independence ignores correlations (e.g. price and raw-material costs often move together), which widens the spread for commodity processes.</p>
              </Calc>
            </div>
          )}
          {tab === 'risk' && (
            <div className="grid g2">
              <RiskGrid risks={risks} />
              <div className="table-wrap">
                <table className="t compact">
                  <thead><tr><th>#</th><th>Risk</th><th className="num">L</th><th className="num">I</th><th className="num">Adverse ΔNPV</th></tr></thead>
                  <tbody>{risks.map((r, k) => <tr key={r.key}><td>{k + 1}</td><td>{r.label}<div className="tiny muted">{r.why}</div></td><td className="num">{r.likelihood}</td><td className="num">{r.impact}</td><td className="num neg">{omr(r.adverse)}</td></tr>)}</tbody>
                </table>
              </div>
              <div className="tiny muted" style={{ gridColumn: '1 / -1' }}>Impact score = ⌈|adverse ΔNPV| / |base NPV| × 5⌉ (capped 1–5), computed by the engine. Likelihood scores are analyst judgements listed beside each risk.</div>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}

const fmtR = (r: number) => `${r >= 0 ? '+' : ''}${(r * 100).toFixed(0)}%`;

function RiskGrid({ risks }: { risks: { key: string; label: string; likelihood: number; impact: number }[] }) {
  const cell = 56;
  const color = (l: number, im: number) => (l * im >= 15 ? 'var(--bad-bg)' : l * im >= 8 ? 'var(--warn-bg)' : 'var(--good-bg)');
  return (
    <svg viewBox={`0 0 ${cell * 5 + 40} ${cell * 5 + 40}`} width="100%" style={{ maxWidth: 360 }} role="img" aria-label="Risk matrix">
      {[1, 2, 3, 4, 5].map((l) => [1, 2, 3, 4, 5].map((im) => <rect key={`${l}${im}`} x={30 + (im - 1) * cell} y={(5 - l) * cell} width={cell - 2} height={cell - 2} fill={color(l, im)} rx={3} />))}
      {risks.map((r, k) => {
        const same = risks.filter((x, j) => j < k && x.likelihood === r.likelihood && x.impact === r.impact).length;
        return (
          <g key={r.key}>
            <title>{`${r.label}: likelihood ${r.likelihood}, impact ${r.impact}`}</title>
            <circle cx={30 + (r.impact - 1) * cell + 12 + (same % 3) * 15} cy={(5 - r.likelihood) * cell + 14 + Math.floor(same / 3) * 15} r={7} fill="var(--chart-1)" />
            <text x={30 + (r.impact - 1) * cell + 12 + (same % 3) * 15} y={(5 - r.likelihood) * cell + 17.5 + Math.floor(same / 3) * 15} fontSize={8.5} textAnchor="middle" fill="#fff">{k + 1}</text>
          </g>
        );
      })}
      <text x={30 + cell * 2.5} y={cell * 5 + 18} fontSize={11} textAnchor="middle" fill="var(--text-2)">Impact →</text>
      <text x={10} y={cell * 2.5} fontSize={11} textAnchor="middle" fill="var(--text-2)" transform={`rotate(-90 10 ${cell * 2.5})`}>Likelihood →</text>
    </svg>
  );
}
