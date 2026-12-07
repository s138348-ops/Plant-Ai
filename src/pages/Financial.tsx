import { useState } from 'react';
import { breakEvenCurve } from '../engine/analysis';
import { wacc } from '../engine/model';
import { full, omr, pct, price, yrs } from '../lib/format';
import { useProject } from '../state';
import { BreakEvenChart, CashFlowChart, LinesChart } from '../ui/charts';
import { Calc, Eq, Kpi, NumInput, PageHead, Panel, Seg } from '../ui/components';

const COLS: { key: string; label: string; set: 'pl' | 'cf' | 'debt' }[] = [
  { key: 'production', label: 'Production', set: 'pl' },
  { key: 'revenue', label: 'Revenue', set: 'pl' },
  { key: 'byProductRevenue', label: 'By-products', set: 'pl' },
  { key: 'variableCost', label: 'Variable cost', set: 'pl' },
  { key: 'fixedCost', label: 'Fixed cost', set: 'pl' },
  { key: 'ebitda', label: 'EBITDA', set: 'pl' },
  { key: 'depreciation', label: 'Depreciation', set: 'pl' },
  { key: 'interest', label: 'Interest', set: 'pl' },
  { key: 'ebt', label: 'EBT', set: 'pl' },
  { key: 'tax', label: 'Tax', set: 'pl' },
  { key: 'netProfit', label: 'Net profit', set: 'pl' },
  { key: 'capex', label: 'CAPEX', set: 'cf' },
  { key: 'workingCapitalChange', label: 'Δ Working capital', set: 'cf' },
  { key: 'vatTiming', label: 'VAT timing', set: 'cf' },
  { key: 'salvage', label: 'Salvage', set: 'cf' },
  { key: 'fcffUnlevered', label: 'Project FCF', set: 'cf' },
  { key: 'cumulativeFcff', label: 'Cumulative FCF', set: 'cf' },
  { key: 'discountedFcff', label: 'Discounted FCF', set: 'cf' },
  { key: 'cumulativeDiscountedFcff', label: 'Cum. discounted', set: 'cf' },
  { key: 'loanDraw', label: 'Loan draw', set: 'debt' },
  { key: 'interest', label: 'Interest', set: 'debt' },
  { key: 'principal', label: 'Principal', set: 'debt' },
  { key: 'debtService', label: 'Debt service', set: 'debt' },
  { key: 'dscr', label: 'DSCR', set: 'debt' },
  { key: 'fcfe', label: 'Equity FCF', set: 'debt' },
];

export default function Financial() {
  const { analysis, spec, setOverride } = useProject();
  const r = analysis.result;
  const k = r.kpis;
  const i = r.inputs;
  const [set, setSet] = useState<'pl' | 'cf' | 'debt'>('cf');
  const [disc, setDisc] = useState(false);
  const cols = COLS.filter((c) => c.set === set);
  const op = r.rows.filter((x) => x.phase === 'operation');
  return (
    <div className="page">
      <PageHead title="Financial analysis" desc={`Nominal end-of-year cash flows, ${i.constructionYears} construction year(s) + ${i.lifetime} operating years. Project cash flow (FCFF) is discounted at the WACC; equity cash flow (FCFE) at the cost of equity.`} />
      <div className="kpis">
        <Kpi label="Net present value" value={omr(k.npv)} tone={k.npv >= 0 ? 'good' : 'bad'} sub={`@ ${pct(k.discountRate)}`} />
        <Kpi label="Project return (IRR)" value={pct(k.irr)} tone={k.irr !== null && k.irr > k.discountRate ? "good" : "bad"} sub={`after tax · minimum required ${pct(k.discountRate)} (WACC)`} />
        <Kpi label="Equity NPV / IRR" value={omr(k.equityNpv)} sub={`IRR ${pct(k.equityIrr)} @ Ke ${pct(i.costOfEquity)}`} />
        <Kpi label="Return on investment" value={pct(k.roi)} />
        <Kpi label="Payback (simple)" value={yrs(k.paybackSimple)} />
        <Kpi label="Payback (discounted)" value={yrs(k.paybackDiscounted)} />
        <Kpi label="Profitability index" value={k.profitabilityIndex.toFixed(2)} sub="PV inflows / PV investment" />
        <Kpi label="Break-even price" value={price(k.breakEvenPrice)} sub={`OMR/${i.unit} (accounting)`} />
        <Kpi label="Gross / net margin" value={`${pct(k.grossMargin, 0)} / ${pct(k.netMargin, 0)}`} />
        <Kpi label="Min / avg DSCR" value={k.minDscr === null ? 'no debt' : `${k.minDscr.toFixed(2)} / ${k.avgDscr?.toFixed(2)}`} />
      </div>
      <div className="grid g2">
        <Panel title={disc ? 'Discounted cash flow' : 'Annual and cumulative cash flow'} actions={<Seg value={disc ? 'd' : 'n'} onChange={(v) => setDisc(v === 'd')} options={[{ v: 'n', label: 'Nominal' }, { v: 'd', label: 'Discounted' }]} />}>
          <CashFlowChart rows={r.rows} discounted={disc} />
        </Panel>
        <Panel title="Break-even analysis" sub={`Break-even at ${pct(k.breakEvenUtilisation, 0)} of capacity (steady state, average depreciation & interest)`}>
          <BreakEvenChart data={breakEvenCurve(r)} current={i.utilisation * i.salesFraction} />
        </Panel>
      </div>
      {(() => {
        const build = r.rows.filter((x) => x.phase === 'construction');
        const tot = build.reduce((t, x) => t + x.capex, 0) || 1;
        return (
          <Panel
            title={`Construction schedule – ${build.length} year${build.length === 1 ? '' : 's'} to build`}
            sub="Capital is spent gradually while the plant is engineered and built (S-curve: slow start, peak during construction, tail at commissioning). Revenue starts after construction."
            actions={
              <span className="row" style={{ gap: 6, alignItems: 'center' }}>
                <span className="small muted">Build years</span>
                <NumInput width={64} ariaLabel="Construction years" value={i.constructionYears} min={1} max={6} step={1} overridden={spec.overrides.constructionYears?.by === 'user'} onCommit={(v) => setOverride('constructionYears', Math.round(v), 'user', { note: 'Customer-provided construction period' })} />
              </span>
            }
            flush
          >
            <div className="table-wrap">
              <table className="t compact">
                <thead><tr><th>Year</th>{build.map((x) => <th key={x.year} className="num">{x.year}</th>)}<th className="num">Total</th></tr></thead>
                <tbody>
                  <tr><td>Capital spent (OMR)</td>{build.map((x) => <td key={x.year} className="num">{omr(x.capex)}</td>)}<td className="num">{omr(tot)}</td></tr>
                  <tr><td>Share of investment</td>{build.map((x) => <td key={x.year} className="num">{pct(x.capex / tot, 0)}</td>)}<td className="num">100%</td></tr>
                  <tr><td>Cumulative cash position</td>{build.map((x) => <td key={x.year} className="num neg">{omr(x.cumulativeFcff)}</td>)}<td /></tr>
                </tbody>
              </table>
            </div>
          </Panel>
        );
      })()}
      <Panel title="Revenue, operating cost and net profit">
        <LinesChart data={op.map((x) => ({ year: x.year, revenue: x.revenue + x.byProductRevenue, opex: x.opex, netProfit: x.netProfit }))} xKey="year" series={[{ key: 'revenue', label: 'Revenue' }, { key: 'opex', label: 'Operating cost' }, { key: 'netProfit', label: 'Net profit' }]} />
      </Panel>
      <Panel title="Cash-flow statement (OMR)" actions={<Seg value={set} onChange={setSet} options={[{ v: 'pl', label: 'Profit & loss' }, { v: 'cf', label: 'Project cash flow' }, { v: 'debt', label: 'Debt & equity' }]} />} flush>
        <div className="table-wrap" style={{ maxHeight: 480 }}>
          <table className="t compact">
            <thead><tr><th>Year</th><th>t</th>{cols.map((c) => <th key={c.key + c.set} className="num">{c.label}</th>)}</tr></thead>
            <tbody>
              {r.rows.map((x) => (
                <tr key={x.t}>
                  <td>{x.year}</td>
                  <td className="muted">{x.t}{x.phase === 'construction' ? ' c' : ''}</td>
                  {cols.map((c) => {
                    const v = (x as unknown as Record<string, number | null>)[c.key];
                    return <td key={c.key + c.set} className={`num ${typeof v === 'number' && v < 0 ? 'neg' : ''}`}>{v === null || v === undefined ? '—' : c.key === 'dscr' ? v.toFixed(2) : full(v)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Calc title="Equations (deterministic engine)" open>
        <Eq>{`EBITDA = revenue + by-products − variable cost − fixed cost
Tax = CIT × max(0, EBT − loss carried forward), 0 during the ${i.taxHolidayYears}-year holiday
FCFF_t = EBITDA − tax on EBIT − CAPEX − ΔWC ± recoverable-VAT timing + salvage
NPV = Σ FCFF_t / (1 + WACC)^t,  t = 0 … ${i.constructionYears + i.lifetime - 1}  → ${full(k.npv)} OMR
IRR: NPV(IRR) = 0 (bracketing + bisection)  → ${pct(k.irr, 2)}
WACC = D/V × r_d × (1 − CIT) + E/V × r_e = ${pct(i.debtFraction, 0)} × ${pct(i.interestRate)} × (1 − ${pct(i.citRate, 0)}) + ${pct(1 - i.debtFraction, 0)} × ${pct(i.costOfEquity)} = ${pct(wacc(i), 2)}
ROI = average annual net profit / TCI = ${full(k.avgNetProfit)} / ${full(k.tci)} = ${pct(k.roi)}
Payback = first time cumulative FCF ≥ 0, measured from start of operation (linear interpolation)
MSP: price p such that NPV(p) = 0 (bisection) → ${k.msp === null ? 'n/a' : price(k.msp)} OMR/${i.unit}
Break-even utilisation = fixed cost (incl. avg depreciation & interest) / (unit contribution × capacity)`}</Eq>
        <p className="small">Loan: {pct(i.debtFraction, 0)} of FCI + start-up, {i.loanTenor}-year annuity after {i.graceYears} grace year(s), interest {pct(i.interestRate)}; interest during construction accrues on mid-year draws. Validated against closed-form benchmarks in <span className="mono">tests/finance.test.ts</span>.</p>
      </Calc>
    </div>
  );
}
