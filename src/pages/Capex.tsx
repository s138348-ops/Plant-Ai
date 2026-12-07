import { full, omr, pct } from '../lib/format';
import { useProject } from '../state';
import { HBarChart } from '../ui/charts';
import { Calc, Eq, Kpi, Note, PageHead, Panel, ProvBadge } from '../ui/components';
import { langCheck } from '../engine/insight';
import EquipmentList from '../ui/EquipmentList';

export default function Capex() {
  const { analysis } = useProject();
  const r = analysis.result;
  const c = r.capex;
  const i = r.inputs;
  const b = analysis.built;
  const groups = [
    { label: 'Purchased equipment', value: c.equipment },
    { label: 'Customs on equipment', value: c.customsOnEquipment },
    { label: 'Other direct costs', value: c.direct - c.equipment - c.customsOnEquipment },
    { label: 'Indirect costs', value: c.indirect },
    { label: 'Contingency', value: c.contingency },
    { label: 'Non-recoverable VAT', value: c.nonRecoverableVat },
    { label: 'Start-up', value: c.startup },
    { label: 'Working capital', value: c.workingCapital },
  ].filter((g) => g.value > 0);
  return (
    <div className="page">
      <PageHead title="Capital expenditure" desc={`Factorial estimate (${b.prov.factors?.note ?? ''}). Accuracy corresponds to AACE Class 4–5 (−30%/+50%) until vendor quotations are obtained.`} />
      <div className="kpis">
        <Kpi label="Total capital investment" value={omr(c.tci)} sub="OMR" prov={b.prov.equipmentCost} />
        <Kpi label="Fixed capital (FCI)" value={omr(c.fci)} sub={`Lang factor ${(c.fci / c.equipment).toFixed(2)} × E`} />
        <Kpi label="Delivered equipment (E)" value={omr(c.equipment)} sub={`${pct(i.importedEquipmentShare, 0)} imported`} />
        <Kpi label="Working capital" value={omr(c.workingCapital)} sub={`${pct(i.workingCapitalPct, 0)} of FCI`} prov={b.prov.workingCapitalPct} />
        <Kpi label="Customs + non-rec. VAT" value={omr(c.customsOnEquipment + c.nonRecoverableVat)} sub={`${i.customsExempt ? 'customs exempt' : 'customs 5%'} · VAT ${i.vatMode}`} />
        <Kpi label="Capital intensity" value={full(c.tci / Math.max(1, i.capacity), c.tci / i.capacity < 10 ? 2 : 0)} sub={`OMR per ${i.unit}/yr capacity`} />
      </div>
      <div className="grid g-21">
        <Panel title="CAPEX breakdown" flush>
          <div className="table-wrap">
            <table className="t compact">
              <thead><tr><th>Item</th><th>Basis</th><th className="num">OMR</th><th className="num">% TCI</th></tr></thead>
              <tbody>
                {c.lines.filter((l) => l.amount !== 0 || ['equipment', 'customs', 'vat'].includes(l.key)).map((l) => (
                  <tr key={l.key}><td>{l.label}</td><td className="small mono">{l.basis}</td><td className="num">{full(l.amount)}</td><td className="num">{pct(l.amount / c.tci)}</td></tr>
                ))}
                <tr className="sub"><td>Fixed capital investment (FCI)</td><td /><td className="num">{full(c.fci)}</td><td className="num">{pct(c.fci / c.tci)}</td></tr>
                <tr className="total"><td>Total capital investment (TCI)</td><td /><td className="num">{full(c.tci)}</td><td className="num">100%</td></tr>
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Composition"><HBarChart data={groups.map((g) => ({ label: g.label, value: g.value }))} /></Panel>
      </div>
      <Panel title="Equipment list – edit, add or remove items" sub="Change any equipment cost or enter your vendor quotations; the total capital investment is recalculated immediately">
        <EquipmentList />
      </Panel>
      <Panel title="Construction phasing">
        <table className="t compact">
          <thead><tr><th>Year</th>{i.capexPhasing.map((_, k) => <th key={k} className="num">{i.baseYear + k}</th>)}</tr></thead>
          <tbody><tr><td>Share of FCI</td>{i.capexPhasing.map((p, k) => <td key={k} className="num">{pct(p, 0)}</td>)}</tr>
            <tr><td>CAPEX (OMR)</td>{r.rows.filter((x) => x.phase === 'construction').map((x) => <td key={x.t} className="num">{full(-x.capex)}</td>)}</tr></tbody>
        </table>
      </Panel>
      {(() => {
        const lc = langCheck(b.template, r);
        return lc.applicable ? (
          <Note tone={Math.abs(lc.diff) <= 0.3 ? undefined : 'warn'}>
            <b>Cross-check with the Lang method:</b> the detailed factorial estimate gives FCI/E = {lc.ratio.toFixed(2)}. The Lang (1948) factor for a {lc.label} plant is {lc.lang.toFixed(2)}, i.e. FCI ≈ {omr(lc.fciLang)} OMR. Difference {(lc.diff * 100).toFixed(0)}% {Math.abs(lc.diff) <= 0.3 ? '– within the ±30% accuracy of a study estimate.' : '– larger than ±30%; check the factor selection.'} (Lang factors as tabulated in Turton et al. 2018.)
          </Note>
        ) : (
          <Note>Lang-factor cross-check not applicable: this estimate is on an installed-cost (EPC) or commercial fit-out basis, not on delivered equipment cost.</Note>
        );
      })()}
      <Calc title="Equations and conventions" open>
        <Eq>{`E = E_ref × (Q / Q_ref)^n  — six-tenths-type scaling (n = ${b.template.scaleExponent})
Direct = E × (1 + Σ f_direct) + customs;  Indirect = E × Σ f_indirect;  Contingency = f_c × E
FCI = Direct + Indirect + Contingency + site preparation + land purchase
Customs = rate × imported share × E  (capitalised once; zero inside free zones / with exemption)
Non-recoverable VAT = 5% × (FCI − land − customs) only when the business cannot recover input VAT
TCI = FCI + non-recoverable VAT + start-up (${pct(i.startupPct, 0)} FCI) + working capital (${pct(i.workingCapitalPct, 0)} FCI)`}</Eq>
        <p className="small">Factor basis <ProvBadge prov={b.prov.factors} />; equipment basis <ProvBadge prov={b.prov.equipmentCost} />. {b.template.costBasisNote}</p>
        <Note>Recoverable VAT on construction is a cash-timing item (paid during construction, refunded the next year) and is shown in the cash-flow table, not in TCI.</Note>
      </Calc>
    </div>
  );
}
