import { useRef, useState } from 'react';
import { deterministicNarrative, interpretResults } from '../ai/agents';
import { CLASS_LABEL } from '../data/db';
import { omr, pct, price, yrs } from '../lib/format';
import { t } from '../lib/i18n';
import { useProject } from '../state';
import { plainReading } from '../engine/insight';
import { CashFlowChart, GroupBarChart } from '../ui/charts';
import ByProductsPanel from '../ui/ByProducts';
import { ClassBadge, Kpi, Note, PageHead, Panel, Spinner } from '../ui/components';

export function decisionTone(cls: string): 'good' | 'warn' | 'bad' | 'info' {
  return cls.startsWith('Highly') || cls === 'Feasible' ? 'good' : cls.startsWith('Conditionally') ? 'warn' : cls.startsWith('Currently') ? 'bad' : 'info';
}

const short = (v: number) => (Math.abs(v) >= 1e9 ? `${(v / 1e9).toFixed(2)} B` : Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)} M` : omr(v));

export function DecisionCard() {
  const { analysis } = useProject();
  const d = analysis.decision;
  const k = analysis.result.kpis;
  const beats = k.irr !== null && k.irr >= k.wacc;
  return (
    <div className={`decision decision-wide ${decisionTone(d.cls)}`}>
      <div className="decision-main">
        <div className="small muted">{t('Feasibility decision')}</div>
        <div className="cls">{d.cls}</div>
        <div className="small muted">Data quality {(d.dataQuality.score * 100).toFixed(0)}/100</div>
      </div>
      <dl className="decision-kpis">
        <div><dt>Net present value</dt><dd className={k.npv >= 0 ? 'pos' : 'neg'}><small>OMR</small> {short(k.npv)}</dd></div>
        <div><dt>Return vs minimum</dt><dd className={beats ? 'pos' : 'neg'}>{pct(k.irr)} <small>vs {pct(k.wacc)}</small></dd></div>
        <div><dt>Payback</dt><dd>{yrs(k.paybackSimple)}</dd></div>
        <div><dt>Total investment</dt><dd><small>OMR</small> {short(k.tci)}</dd></div>
      </dl>
      <div className="decision-why">
        <div className="small">{d.reasons.join(' ')}</div>
        {d.toBecomeFeasible.length > 0 && (
          <ul className="clean small" style={{ marginTop: 6 }}>
            {d.toBecomeFeasible.map((x) => (
              <li key={x}>→ {x}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { analysis, lang, ai, update } = useProject();
  const { result, built, scen, mc, decision } = analysis;
  const k = result.kpis;
  const i = result.inputs;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ctl = useRef<AbortController | null>(null);

  const interpret = async () => {
    ctl.current = new AbortController();
    setBusy(true);
    setErr('');
    setText('');
    try {
      const out = await interpretResults(analysis, lang, setText, ctl.current.signal);
      setText(out);
      update((s) => ({ ...s, aiLog: [...s.aiLog, { at: new Date().toISOString(), task: 'interpretation', summary: out.slice(0, 4000) }] }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <PageHead title="Executive dashboard" desc={`${built.template.name} · ${built.location.name} · ${omr(i.capacity)} ${i.unit}/yr · ${i.lifetime}-year life · base year ${i.baseYear}. All values OMR, nominal, ex-VAT.`} />
      <DecisionCard />
      <Panel title="What this means for your idea" sub="The result in everyday language – the numbers behind each point are in the KPI cards and the following pages">
        <div className="plain">
          {plainReading(analysis).map((pt) => (
            <div key={pt.title} className={`plain-item ${pt.tone}`}>
              <h4>{pt.title}</h4>
              <p>{pt.text}</p>
            </div>
          ))}
        </div>
      </Panel>
      <div className="kpis">
        <Kpi label="Total capital investment" value={omr(k.tci)} sub={`FCI ${omr(k.fci)}`} prov={built.prov.equipmentCost} />
        <Kpi label="Net present value" value={omr(k.npv)} tone={k.npv >= 0 ? 'good' : 'bad'} sub={`at ${pct(k.discountRate)} WACC`} />
        <Kpi label="Project return (IRR)" value={pct(k.irr)} tone={k.irr !== null && k.irr > k.discountRate ? 'good' : 'bad'} sub={`must beat ${pct(k.discountRate)} minimum required (WACC) · equity ${pct(k.equityIrr)}`} />
        <Kpi label="Payback (simple)" value={yrs(k.paybackSimple)} sub="from start of operation" />
        <Kpi label="Payback (discounted)" value={yrs(k.paybackDiscounted)} />
        <Kpi label="Return on investment" value={pct(k.roi)} sub="avg net profit / TCI" />
        <Kpi label="Annual revenue" value={omr(k.revenue)} sub="steady state" prov={built.prov.price} />
        <Kpi label="Net profit" value={omr(k.netProfit)} tone={k.netProfit >= 0 ? 'good' : 'bad'} sub={`avg ${omr(k.avgNetProfit)}/yr`} />
        <Kpi label="Fixed OPEX" value={omr(k.fixedOpex)} sub="per year" />
        <Kpi label="Variable OPEX" value={omr(k.variableOpex)} sub="per year" />
        <Kpi label={`Profit margin per ${i.unit}`} value={i.price > 0 ? pct((i.price - k.unitCost) / i.price, 0) : '—'} tone={i.price - k.unitCost >= 0 ? 'good' : 'bad'} sub={`sell ${price(i.price)} − cost ${price(k.unitCost)} = ${price(i.price - k.unitCost)} OMR/${i.unit}`} />
        <Kpi label="Minimum selling price" value={k.msp === null ? '—' : price(k.msp)} sub={`OMR/${i.unit} vs ${price(i.price)}`} />
        <Kpi label="Break-even capacity" value={pct(k.breakEvenUtilisation, 0)} sub={k.breakEvenUnits === null ? '' : `${omr(k.breakEvenUnits)} ${i.unit}/yr`} />
        <Kpi label="Min DSCR" value={k.minDscr === null ? 'no debt' : k.minDscr.toFixed(2)} sub={`${pct(i.debtFraction, 0)} debt`} />
      </div>

      <ByProductsPanel />

      <div className="grid g-21">
        <Panel title={t('Cash flow')} sub="Annual project free cash flow (unlevered) and cumulative position">
          <CashFlowChart rows={result.rows} />
        </Panel>
        <Panel title={t('Scenarios')} sub={`Monte Carlo: ${pct(mc.probPositive, 0)} probability of NPV > 0`}>
          <GroupBarChart data={scen.map((s) => ({ name: s.def.label.replace(' (base)', ''), npv: s.result.kpis.npv }))} series={[{ key: 'npv', label: 'NPV' }]} height={200} />
          <div className="table-wrap">
            <table className="t compact">
              <thead>
                <tr>
                  <th />
                  <th className="num">NPV</th>
                  <th className="num">IRR</th>
                  <th className="num">Payback</th>
                </tr>
              </thead>
              <tbody>
                {scen.map((s) => (
                  <tr key={s.def.key}>
                    <td>{t(s.def.label)}</td>
                    <td className={`num ${s.result.kpis.npv < 0 ? 'neg' : ''}`}>{omr(s.result.kpis.npv)}</td>
                    <td className="num">{pct(s.result.kpis.irr)}</td>
                    <td className="num">{yrs(s.result.kpis.paybackSimple)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <div className="grid g2">
        <Panel
          title="Interpretation"
          actions={
            <>
              {busy && (
                <button className="btn sm" onClick={() => ctl.current?.abort()}>
                  Stop
                </button>
              )}
              <button className="btn sm" disabled={busy || ai?.mode === 'offline'} onClick={interpret} title={ai?.detail}>
                {busy ? <Spinner /> : null} AI interpretation
              </button>
            </>
          }
        >
          {err && <Note tone="bad">{err}</Note>}
          {text ? (
            <div className="stack">
              <span className="badge ai">AI-generated text – verify before use</span>
              <div style={{ whiteSpace: 'pre-wrap' }} className="small">
                {text}
              </div>
            </div>
          ) : busy ? (
            <div className="small muted">Thinking…</div>
          ) : (
            <div className="small">{deterministicNarrative(analysis)}</div>
          )}
        </Panel>
        <Panel title="Feasibility criteria" sub="Classification methodology: rule-based, thresholds stated">
          <div className="table-wrap">
            <table className="t compact">
              <tbody>
                {decision.criteria.map((c) => (
                  <tr key={c.label}>
                    <td>
                      {c.label}
                      <div className="tiny muted">{c.rule}</div>
                    </td>
                    <td className="num">{c.value}</td>
                    <td>{c.pass === null ? <span className="pill">n/a</span> : c.pass ? <span className="pill good">✓ pass</span> : <span className="pill bad">✗ fail</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row small" style={{ marginTop: 8 }}>
            Key-input data classes:
            {Object.entries(decision.dataQuality.shares).map(([c, s]) => (
              <span key={c} className="row" style={{ gap: 4 }} title={CLASS_LABEL[c]}>
                <ClassBadge cls={c} /> {(s * 100).toFixed(0)}%
              </span>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Rules applied & warnings">
        <ul className="clean small">
          {built.notes.map((n) => (
            <li key={n}>• {n}</li>
          ))}
          {result.warnings.map((w) => (
            <li key={w} style={{ color: 'var(--warn)' }}>
              ⚠ {w}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
