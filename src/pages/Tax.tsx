import { DB_VERSION, dp, source } from '../data/db';
import { full, pct } from '../lib/format';
import { useProject } from '../state';
import { Calc, Eq, Kpi, Note, PageHead, Panel, ProvBadge } from '../ui/components';

const RULE_DPS = ['tax.cit_standard', 'tax.cit_sme', 'tax.loss_cf', 'tax.vat', 'tax.vat_threshold', 'tax.customs', 'tax.wht_services', 'tax.dep_building', 'tax.dep_machinery', 'tax.dep_heavy', 'tax.zone_holiday_new', 'tax.madayn_holiday', 'tax.pillar2'];

export default function Tax() {
  const { analysis, spec, update } = useProject();
  const r = analysis.result;
  const i = r.inputs;
  const b = analysis.built;
  const op = r.rows.filter((x) => x.phase === 'operation');
  const totalTax = op.reduce((s, x) => s + x.tax, 0);
  return (
    <div className="page">
      <PageHead title="Taxation & regulations" desc="Oman tax rules engine: corporate income tax, small-company rate, zone exemptions, loss carry-forward, tax depreciation, VAT (recoverable vs non-recoverable) and customs. Rules are applied automatically from the location and project profile and are shown below." />
      <div className="kpis">
        <Kpi label="CIT rate applied" value={pct(i.citRate, 0)} prov={b.prov.citRate} />
        <Kpi label="Tax holiday" value={`${i.taxHolidayYears} yr`} prov={b.prov.taxHolidayYears} />
        <Kpi label="VAT treatment" value={i.vatMode === 'zoneZeroRated' ? 'Zero-rated' : i.vatMode === 'recoverable' ? 'Recoverable' : 'Non-recoverable'} prov={b.prov.vatRate} />
        <Kpi label="Customs on imports" value={i.customsExempt ? 'Exempt' : pct(i.customsRate, 0)} prov={b.prov.customsRate} />
        <Kpi label="Total CIT over life" value={full(totalTax)} sub="OMR (nominal)" />
        <Kpi label="Customs + non-rec. VAT" value={full(r.capex.customsOnEquipment + r.capex.nonRecoverableVat)} sub="capitalised once" />
      </div>
      <Panel title="Rules applied to this project">
        <ul className="clean small">{b.notes.map((n) => <li key={n}>• {n}</li>)}</ul>
        <div className="row" style={{ marginTop: 10 }}>
          <label className="check"><input type="checkbox" checked={spec.incentives.industrialCustomsExemption} onChange={(e) => update((s) => ({ ...s, incentives: { ...s.incentives, industrialCustomsExemption: e.target.checked } }))} /> Industrial-licence customs exemption</label>
          <label className="check"><input type="checkbox" checked={spec.incentives.optionalEstateHoliday} onChange={(e) => update((s) => ({ ...s, incentives: { ...s.incentives, optionalEstateHoliday: e.target.checked } }))} /> Optional 5-year industrial-estate exemption (Madayn)</label>
          <label className="check"><input type="checkbox" checked={spec.incentives.conservative} onChange={(e) => update((s) => ({ ...s, incentives: { ...s.incentives, conservative: e.target.checked } }))} /> Conservative: ignore all incentives</label>
        </div>
      </Panel>
      <Panel title="Tax schedule (OMR)" flush>
        <div className="table-wrap" style={{ maxHeight: 420 }}>
          <table className="t compact">
            <thead><tr><th>Year</th><th className="num">EBITDA</th><th className="num">Tax depreciation</th><th className="num">Interest</th><th className="num">EBT</th><th className="num">Taxable income</th><th className="num">CIT</th><th>Status</th></tr></thead>
            <tbody>
              {op.map((x, k) => (
                <tr key={x.t}>
                  <td>{x.year}</td><td className="num">{full(x.ebitda)}</td><td className="num">{full(x.depreciation)}</td><td className="num">{full(x.interest)}</td>
                  <td className={`num ${x.ebt < 0 ? 'neg' : ''}`}>{full(x.ebt)}</td><td className="num">{full(x.taxableIncome)}</td><td className="num">{full(x.tax)}</td>
                  <td className="small">{k < i.taxHolidayYears ? 'exempt (holiday)' : x.taxableIncome <= 0 && x.ebt > 0 ? 'losses offset' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Calc title="Method" open>
        <Eq>{`Taxable income_t = max(0, EBT_t − available losses);  CIT_t = rate × taxable income_t
Losses expire after ${i.lossCarryForwardYears} years; losses made during exemption years carry forward without time limit (PwC)
Tax depreciation: buildings ${pct(i.depBuildingRate, 0)} straight-line; plant & machinery ${pct(i.depMachineryRate, 0)} declining-balance pool; balancing allowance at end of life
VAT: output VAT excluded from revenue; input VAT on CAPEX/OPEX is ${i.vatMode === 'recoverable' ? 'recovered (timing only)' : i.vatMode === 'zoneZeroRated' ? 'not charged (zone zero-rating)' : 'a cost (capitalised / expensed)'}`}</Eq>
        <Note tone="warn">Interest deductibility limits (30% of tax-EBITDA), withholding tax on payments abroad, the 15% Pillar Two domestic minimum tax for groups with revenue ≥ EUR 750 M, and Omanisation obligations are flagged but not modelled. Confirm eligibility for any exemption with the Tax Authority and the zone authority.</Note>
      </Calc>
      <Panel title="Oman tax database (as used)" sub={`Database ${DB_VERSION}`} flush>
        <div className="table-wrap">
          <table className="t compact">
            <thead><tr><th>Rule</th><th className="num">Value</th><th>Class</th><th>Source</th><th>Effective</th></tr></thead>
            <tbody>
              {RULE_DPS.map((id) => {
                const d = dp(id);
                const s = source(d.sources[0]);
                return (
                  <tr key={id}>
                    <td>{d.label}<div className="tiny muted">{d.notes}</div></td>
                    <td className="num">{d.unit === 'fraction' ? pct(d.value, d.value < 0.1 ? 1 : 0) : `${full(d.value, d.value % 1 ? 2 : 0)} ${d.unit}`}</td>
                    <td><ProvBadge prov={{ cls: d.cls, sources: d.sources, confidence: d.confidence, dp: d.id, note: d.method }} /></td>
                    <td className="small">{s ? s.publisher : d.sources[0]}</td>
                    <td className="small">{d.effective ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
