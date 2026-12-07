import { totalProductCost } from '../engine/insight';
import { full, omr, pct, price } from '../lib/format';
import { useProject } from '../state';
import { HBarChart } from '../ui/charts';
import { Calc, Eq, Kpi, PageHead, Panel, ProvBadge } from '../ui/components';
import GasPanel from '../ui/GasPanel';

export default function Opex() {
  const { analysis } = useProject();
  const r = analysis.result;
  const o = r.opex;
  const i = r.inputs;
  const b = analysis.built;
  const k = r.kpis;
  const prod = i.capacity * i.utilisation * i.salesFraction;
  const total = o.variableAnnual + o.fixedAnnual;
  const all = [...o.variable.map((v) => ({ label: v.label.split(' (')[0], value: v.annual })), ...o.fixed.map((f) => ({ label: f.label.split(' (')[0], value: f.annual }))].filter((x) => x.value > 0).sort((a, c) => c.value - a.value).slice(0, 10);
  const tpc = totalProductCost(r);
  const provFor = (key: string) => (key === 'electricity' ? b.prov.electricityPrice : key === 'water' ? b.prov.waterPrice : key === 'gas' ? b.prov.gasPriceUsd : key === 'fuel' ? b.prov.fuelPrice : key === 'labour' ? b.prov.labour : key === 'rent' ? b.prov.landRentPerM2 : key === 'maintenance' ? b.prov.maintenancePct : key === 'insurance' ? b.prov.insurancePct : key.startsWith('rm:') ? i.rawMaterials.find((x) => `rm:${x.name}` === key)?.prov : undefined);
  return (
    <div className="page">
      <PageHead title="Operating expenditure" desc={`Steady-state annual operating cost at ${pct(i.utilisation, 0)} utilisation and ${pct(i.salesFraction, 0)} saleable share (${full(prod)} ${i.unit}/yr), base-year prices. Costs escalate at ${pct(i.costEscalation)} per year in the cash-flow model.`} />
      <div className="kpis">
        <Kpi label="Variable OPEX" value={omr(o.variableAnnual)} sub={`${price(prod ? o.variableAnnual / prod : 0)} OMR/${i.unit}`} />
        <Kpi label="Fixed OPEX" value={omr(o.fixedAnnual)} sub="OMR/yr" />
        <Kpi label="Labour" value={omr(o.labourAnnual)} sub={`${b.derived.employees} employees`} prov={b.prov.labour} />
        <Kpi label="By-product credit" value={omr(o.byProductCredit)} sub="OMR/yr (revenue)" />
        <Kpi label="Unit production cost" value={price(k.unitCost)} sub={`OMR/${i.unit} incl. depreciation`} />
        <Kpi label="Cash unit cost" value={price(k.cashUnitCost)} sub={`OMR/${i.unit}`} />
      </div>
      <div className="grid g2">
        <Panel title="Variable costs" flush>
          <table className="t compact">
            <thead><tr><th>Item</th><th /><th className="num">OMR/{i.unit}</th><th className="num">OMR/yr</th></tr></thead>
            <tbody>
              {o.variable.filter((v) => v.annual !== 0).map((v) => <tr key={v.key}><td>{v.label}</td><td><ProvBadge prov={provFor(v.key)} compact /></td><td className="num">{price(v.perUnit)}</td><td className="num">{full(v.annual)}</td></tr>)}
              <tr className="total"><td>Total variable</td><td /><td className="num">{price(prod ? o.variableAnnual / prod : 0)}</td><td className="num">{full(o.variableAnnual)}</td></tr>
            </tbody>
          </table>
        </Panel>
        <Panel title="Fixed costs" flush>
          <table className="t compact">
            <thead><tr><th>Item</th><th /><th className="num">OMR/yr</th><th className="num">% OPEX</th></tr></thead>
            <tbody>
              {o.fixed.filter((v) => v.annual !== 0).map((v) => <tr key={v.key}><td>{v.label}</td><td><ProvBadge prov={provFor(v.key)} compact /></td><td className="num">{full(v.annual)}</td><td className="num">{pct(v.annual / total)}</td></tr>)}
              <tr className="total"><td>Total fixed</td><td /><td className="num">{full(o.fixedAnnual)}</td><td className="num">{pct(o.fixedAnnual / total)}</td></tr>
            </tbody>
          </table>
        </Panel>
      </div>
      <GasPanel />
      <div className="grid g2">
        <Panel title="Largest cost items"><HBarChart data={all} /></Panel>
        <Panel title="Staffing" flush>
          <div className="table-wrap">
            <table className="t compact">
              <thead><tr><th>Role</th><th className="num">Count</th><th className="num">OMR/month</th><th>Nationality</th><th className="num">OMR/yr loaded</th></tr></thead>
              <tbody>
                {i.labour.map((l, kk) => <tr key={kk}><td>{l.role}</td><td className="num">{l.count}</td><td className="num">{full(l.monthlySalary)}</td><td>{l.omani ? 'Omani' : 'Expatriate'}</td><td className="num">{full(l.count * l.monthlySalary * 12 * (1 + (l.omani ? i.socialOmani : i.socialExpat + i.expatOverhead)))}</td></tr>)}
              </tbody>
            </table>
          </div>
          <div className="tiny muted" style={{ padding: '6px 10px' }}>Employer social insurance: Omani {pct(i.socialOmani)} <ProvBadge prov={b.prov.socialOmani} compact />; expatriate {pct(i.socialExpat)} + {pct(i.expatOverhead, 0)} visa/housing/ticket overhead <ProvBadge prov={b.prov.expatOverhead} compact />.</div>
        </Panel>
      </div>
      <Panel title="Total product cost – Peters, Timmerhaus & West format" sub={`Steady state, base-year prices. Each item compared with the textbook range for preliminary estimates. Total product cost ${full(tpc.tpc)} OMR/yr = ${price(tpc.unit)} OMR/${i.unit}.`} flush>
        <div className="table-wrap">
          <table className="t compact">
            <thead>
              <tr><th>Group</th><th>Item</th><th className="num">OMR/yr</th><th className="num">% of TPC</th><th>Textbook range</th><th>Check</th></tr>
            </thead>
            <tbody>
              {tpc.lines.map((l) => (
                <tr key={l.label}>
                  <td className="small muted">{l.group}</td>
                  <td>{l.label}</td>
                  <td className="num">{full(l.annual)}</td>
                  <td className="num">{pct(l.share)}</td>
                  <td className="small">{l.typical ?? ''}</td>
                  <td className="small">{l.check === undefined ? '' : l.check === 'ok' ? <span className="chk-ok">✓ {l.measured}</span> : <span className="chk-off">{l.check === 'low' ? '▼' : '▲'} {l.measured}</span>}</td>
                </tr>
              ))}
              {o.byProductCredit > 0 && <tr><td className="small muted">Credit</td><td>By-product credit</td><td className="num">−{full(o.byProductCredit)}</td><td /><td /><td /></tr>}
              <tr className="total"><td /><td>Total product cost (TPC)</td><td className="num">{full(tpc.tpc)}</td><td className="num">100%</td><td /><td /></tr>
            </tbody>
          </table>
        </div>
        <div className="tiny muted" style={{ padding: '6px 10px' }}>A value outside the textbook range is not an error – service-type plants, very capital-intensive plants or plants with free feedstock fall outside them – but it should be explainable. Ranges: Peters, Timmerhaus & West (2003), ch. 6, estimation of total product cost.</div>
      </Panel>
      <Calc title="Equations">
        <Eq>{`Production P = capacity × utilisation × saleable share  (market-limited output)
Variable cost = Σ (specific consumption × price × (1 + customs on imported share)) × P  [+5% if VAT non-recoverable]
Labour = Σ count × salary × 12 × (1 + social insurance [+ expat overhead])
Maintenance = ${pct(i.maintenancePct)} × FCI;  Insurance = ${pct(i.insurancePct)} × FCI;  Rent = area × rate
Unit cost = (variable + fixed + depreciation + interest) / P − by-product credit / P`}</Eq>
      </Calc>
    </div>
  );
}
