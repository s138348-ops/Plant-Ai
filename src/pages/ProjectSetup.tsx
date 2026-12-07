// Step 2 of project creation: a structured, plain-language project definition form. Every field starts
// from the cited database / engineering default (shown with its source badge) and can be changed; changed
// values are stored as customer overrides, and the summary on the right recalculates immediately.
import { useState, type ReactNode } from 'react';
import { LOCATIONS, val } from '../data/db';
import { getPath } from '../engine/builder';
import { compareLocations } from '../engine/engineering';
import { turtonOperators } from '../engine/insight';
import { labourAnnual } from '../engine/model';
import type { LabourLine, Provenance } from '../engine/types';
import { full, omr, pct, price as fmtPrice, yrs } from '../lib/format';
import { useProject } from '../state';
import { classifyIdea, classifyOffline } from '../ai/agents';
import { TEMPLATES, findTemplate } from '../data/templates';
import type { Template } from '../data/templates';
import { decisionTone } from './Dashboard';
import GasPanel from '../ui/GasPanel';
import EquipmentList from '../ui/EquipmentList';
import ScheduleTimeline from '../ui/ScheduleTimeline';
import MyProductForm from '../ui/MyProduct';
import { NumInput, Note, ProvBadge } from '../ui/components';

interface FieldProps {
  label: string;
  help: ReactNode;
  value: number;
  unit: string;
  onCommit: (v: number) => void;
  prov?: Provenance;
  changed?: boolean;
  onReset?: () => void;
  frac?: boolean;
  step?: number;
  min?: number;
  max?: number;
}

function Field({ label, help, value, unit, onCommit, prov, changed, onReset, frac, step, min, max }: FieldProps) {
  const shown = frac ? value * 100 : value;
  return (
    <div className="sfield">
      <div className="sfield-head">
        <label>{label}</label>
        <ProvBadge prov={prov} compact />
      </div>
      <div className="sfield-in">
        <NumInput value={shown} onCommit={(v) => onCommit(frac ? v / 100 : v)} overridden={changed} ariaLabel={label} step={step} min={min} max={max} />
        <span className="unit">{frac ? '%' : unit}</span>
        {changed && onReset && (
          <button type="button" className="btn sm ghost" onClick={onReset} title="Return to the suggested value">
            ↺
          </button>
        )}
      </div>
      <div className="hint">{help}</div>
    </div>
  );
}

function Step({ n, title, sub, open, children }: { n: number; title: string; sub: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="setup-step" open={open}>
      <summary>
        <span className="step-n">{n}</span>
        <span>
          <b>{title}</b>
          <span className="small muted"> · {sub}</span>
        </span>
      </summary>
      <div className="setup-body">{children}</div>
    </details>
  );
}

export default function ProjectSetup() {
  const { spec, analysis, update, setOverride, clearOverride, go, stale, ai } = useProject();
  const [prodBusy, setProdBusy] = useState('');
  const match = spec.customTemplate ? null : classifyOffline(`${spec.idea} ${spec.description ?? ''}`);
  const weakMatch = !spec.customTemplate && (!match || match.templateId !== spec.templateId || match.confidence === 'low' || match.by === 'default');
  const aiOn = !!ai && ai.mode !== 'offline';
  /** Switch the product type: every product-specific value (price, equipment, materials, energy, staff, PFD) is rebuilt for it. */
  const switchProduct = (templateId: string, customTemplate?: Template) =>
    update((s) => ({ ...s, templateId, customTemplate, capacity: null, overrides: {}, labourEdit: undefined, equipmentEdit: undefined, pfdEdit: undefined, layoutEdit: undefined, aiLog: [...s.aiLog, { at: new Date().toISOString(), task: 'product', summary: `Product type set to ${customTemplate?.name ?? findTemplate(templateId)?.name ?? templateId}; product-specific values rebuilt.` }] }));
  const estimateWithAi = async () => {
    setProdBusy('The AI is estimating your product: price, equipment, materials, energy and staff…');
    try {
      const r = await classifyIdea(spec.idea, spec.description ?? '');
      switchProduct(r.templateId, r.customTemplate);
      setProdBusy('');
    } catch (e) {
      setProdBusy(`Could not estimate: ${(e as Error).message}`);
    }
  };
  const b = analysis.built;
  const i = b.inputs;
  const r = analysis.result;
  const k = r.kpis;
  const t = b.template;
  const [busyLoc, setBusyLoc] = useState(false);

  // Generic override-backed field
  const F = (key: string, label: string, unit: string, help: ReactNode, opts: Partial<FieldProps> = {}) => (
    <Field
      key={key}
      label={label}
      unit={unit}
      help={help}
      value={Number(getPath(i, key) ?? 0)}
      prov={b.prov[key] ?? b.prov[key.split('.')[0]]}
      changed={spec.overrides[key]?.by === 'user'}
      onCommit={(v) => setOverride(key, v, 'user')}
      onReset={() => clearOverride(key)}
      {...opts}
    />
  );

  // Operation pattern: hours = days × shifts × 8 h
  const hours = i.operatingHours;
  const shifts = hours >= 6500 ? 3 : hours >= 4000 ? 2 : 1;
  const days = Math.round(hours / (shifts * 8));
  const setOperation = (d: number, s: number) => setOverride('operatingHours', Math.max(1, Math.round(d)) * Math.max(1, Math.round(s)) * 8, 'user');
  const perHour = i.capacity / Math.max(1, hours);

  // Workforce
  const labour = i.labour;
  const setLabour = (next: LabourLine[]) => update((s) => ({ ...s, labourEdit: next }));
  const editRow = (k2: number, patch: Partial<LabourLine>) => setLabour(labour.map((l, j) => (j === k2 ? { ...l, ...patch } : l)));
  const heads = labour.reduce((s, l) => s + l.count, 0);
  const omaniHeads = labour.filter((l) => l.omani).reduce((s, l) => s + l.count, 0);
  const minWage = val('labour.minwage_omani');
  const turton = turtonOperators(t);
  const prod = i.capacity * i.utilisation * i.salesFraction;

  const recommendLocation = async () => {
    setBusyLoc(true);
    await new Promise((res) => setTimeout(res, 20));
    const best = compareLocations(spec)[0];
    update((s) => ({ ...s, locationId: best.loc.id, aiLog: [...s.aiLog, { at: new Date().toISOString(), task: 'location', summary: `Weighted location matrix recommended ${best.loc.name} (score ${best.weighted.toFixed(0)}/100).` }] }));
    setBusyLoc(false);
  };

  const tone = decisionTone(analysis.decision.cls);
  return (
    <div className="setup">
      <div className="setup-main">
        <Note>
          <b>Step 2 – check and complete your project.</b> Every value below is already filled in from the cited Omani database or an engineering reference (click a badge to see the source). Change anything you know better – for example your own capacity, salaries or a supplier quotation. Changed values turn blue and are labelled “Customer”. The result on the right updates immediately.
        </Note>

        <Step n={1} title="Product & market" sub="what you sell, at what price, to whom" open>
          <div className={`product-match${weakMatch ? ' weak' : ''}`}>
            <div className="product-match-text">
              <b>{weakMatch ? 'Check the product type' : 'Product type'}</b>
              <span className="small">
                {spec.customTemplate?.userDefined
                  ? `“${spec.customTemplate.name}” uses your own price, capacity, equipment, materials and electricity; staff and cost factors come from “${findTemplate(spec.customTemplate.userDefined.baseTemplateId)?.name ?? 'the base industry'}”.`
                  : spec.customTemplate
                  ? `“${spec.customTemplate.name}” was built by AI for your product – its prices and costs are AI estimates, labelled “AI”.`
                  : weakMatch
                    ? `Your idea is not one of the ${TEMPLATES.length} built-in industries, so prices, equipment, materials and staff below come from the closest one. ${aiOn ? 'Let Claude estimate your exact product from world-market data,' : 'Choose a closer industry,'} or type your own selling price, equipment cost and materials.`
                    : 'All product-specific values (price, equipment, materials, energy, staff) come from this industry. Change it and they are rebuilt.'}
              </span>
            </div>
            <div className="row">
              <select aria-label="Product type" value={spec.customTemplate ? spec.templateId : spec.templateId} onChange={(e) => e.target.value !== spec.templateId && switchProduct(e.target.value)}>
                {spec.customTemplate && <option value={spec.templateId}>{spec.customTemplate.name} ({spec.customTemplate.userDefined ? 'your figures' : 'AI'})</option>}
                {TEMPLATES.map((tp) => (
                  <option key={tp.id} value={tp.id}>{tp.name}</option>
                ))}
              </select>
              {aiOn && (
                <button className="btn primary" disabled={!!prodBusy && !prodBusy.startsWith('Could')} onClick={estimateWithAi}>
                  Estimate my product with AI
                </button>
              )}
            </div>
            {prodBusy && <div className="small muted">{prodBusy}</div>}
            <MyProductForm key={spec.templateId} base={findTemplate(spec.customTemplate?.userDefined?.baseTemplateId ?? spec.customTemplate?.aiGenerated?.baseTemplateId ?? spec.templateId) ?? t} idea={spec.customTemplate?.name ?? spec.idea} onApply={(tp) => switchProduct(tp.id, tp)} />
          </div>
          <div className="small muted" style={{ marginBottom: 8 }}>
            Product: <b>{i.productName}</b> ({t.sector}). Market: {t.market === 'export' ? 'export through an Omani port' : t.market === 'domestic' ? 'Omani domestic market' : 'local customers'}. Price basis: {t.priceKind}.
          </div>
          <div className="sgrid">
            {F('price', 'Selling price (ex-VAT)', `OMR/${i.unit}`, `What a buyer pays you per ${i.unit}, before VAT. This industry usually sells in the range ${t.priceRange[0]}–${t.priceRange[1]} OMR/${i.unit} — use an actual quotation or offtake offer if you already have one.`, { step: 0.001 })}
            {F('salesFraction', 'Share of production you can sell', '%', 'When the market cannot take everything you could produce, the plant is modelled as making only what it can actually sell.', { frac: true, min: 0, max: 100 })}
            {F('marketingPctRevenue', 'Selling & marketing cost', '% of sales', 'Sales commissions, advertising and sales-staff cost, shown as a share of revenue.', { frac: true, min: 0, max: 100 })}
            {F('priceEscalation', 'Yearly price increase', '%/yr', 'How much your selling price is expected to move each year (Oman\'s inflation was 1.0% in 2025 and is projected at 2.6% for 2026).', { frac: true })}
          </div>
        </Step>

        <Step n={2} title="Capacity & operation" sub="how much, how many days, how many shifts" open>
          <div className="sgrid">
            <Field
              label="Design capacity"
              unit={`${i.unit}/yr`}
              help={`The most this plant can make in a year at full load. ${spec.capacity === null ? 'A typical starting size for this industry.' : 'The figure you set.'} This archetype usually falls between ${full(t.capacityRange[0])}–${full(t.capacityRange[1])} ${i.unit}/yr.`}
              value={i.capacity}
              prov={b.prov.capacity}
              changed={spec.capacity !== null}
              onCommit={(v) => update((s) => ({ ...s, capacity: Math.max(1, v) }))}
              onReset={() => update((s) => ({ ...s, capacity: null }))}
            />
            <Field label="Operating days per year" unit="days" help="How many days a year the plant is in operation. Continuous-process plants typically run about 330–350 days, with the remainder set aside for scheduled shutdown." value={days} changed={spec.overrides.operatingHours?.by === 'user'} onCommit={(v) => setOperation(Math.min(366, v), shifts)} onReset={() => clearOverride('operatingHours')} min={1} max={366} />
            <Field label="Shifts per day (8 h each)" unit="shifts" help="Running 3 shifts means the plant never stops. Each extra shift calls for more operators." value={shifts} changed={spec.overrides.operatingHours?.by === 'user'} onCommit={(v) => setOperation(days, Math.min(3, Math.max(1, v)))} onReset={() => clearOverride('operatingHours')} min={1} max={3} step={1} />
            {F('utilisation', 'Average capacity utilisation', '%', 'Very few plants hold 100% output once running, because of downtime, upkeep and demand swings. A steady-state figure of 85–92% is common.', { frac: true, min: 1, max: 100 })}
          </div>
          <div className="tiny muted" style={{ marginTop: 6 }}>
            Operating time {full(hours)} h/yr → production rate {perHour >= 1 ? full(perHour, 2) : perHour.toPrecision(3)} {i.unit}/h, {full(prod)} {i.unit} sold per year at steady state.
          </div>
        </Step>

        <Step n={3} title="Location in Oman" sub="land, utilities, port, incentives">
          <div className="row">
            <select value={b.location.id} onChange={(e) => update((s) => ({ ...s, locationId: e.target.value }))} style={{ maxWidth: 360 }} aria-label="Location">
              {LOCATIONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <button className="btn sm" onClick={recommendLocation} disabled={busyLoc}>
              {busyLoc ? 'Comparing…' : 'Recommend the best location'}
            </button>
            <button className="btn sm ghost" onClick={() => go('locations')}>
              Compare all locations →
            </button>
          </div>
          <div className="small muted" style={{ marginTop: 8 }}>
            {b.location.zoneType} · {b.location.authority}. Tax holiday {i.taxHolidayYears} years · customs {i.customsExempt ? 'exempt' : 'payable'} · {b.location.gas ? 'gas available' : 'no gas network'} · {b.location.portKm} km to {b.location.port}.
          </div>
          <div className="sgrid" style={{ marginTop: 8 }}>
            {F('landArea', 'Plot area', 'm²', 'The plot size needed to fit the process units, storage, internal roads and buildings together — see the Plant layout page for how it is divided up.')}
            {F('landRentPerM2', 'Land lease rate', 'OMR/m²/yr', 'What the industrial zone or estate operator charges per square metre each year.', { step: 0.01 })}
          </div>
        </Step>

        <Step n={4} title="Workforce & salaries" sub={`${heads} employees, ${pct(heads ? omaniHeads / heads : 0, 0)} Omani`}>
          <div className="table-wrap">
            <table className="t compact">
              <thead>
                <tr>
                  <th>Role</th>
                  <th className="num">Number</th>
                  <th>Omani?</th>
                  <th className="num">Basic salary (OMR/month)</th>
                  <th className="num">Cost to employer (OMR/yr)</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {labour.map((l, j) => (
                  <tr key={j}>
                    <td>
                      <input type="text" value={l.role} aria-label="Role" onChange={(e) => editRow(j, { role: e.target.value })} />
                    </td>
                    <td className="num">
                      <NumInput value={l.count} width={70} min={0} step={1} ariaLabel={`${l.role} number`} onCommit={(v) => editRow(j, { count: Math.round(v) })} />
                    </td>
                    <td>
                      <input type="checkbox" checked={l.omani} aria-label={`${l.role} Omani`} onChange={(e) => editRow(j, { omani: e.target.checked })} />
                    </td>
                    <td className="num">
                      <NumInput value={l.monthlySalary} width={90} min={0} ariaLabel={`${l.role} salary`} overridden={l.omani && l.monthlySalary < minWage} onCommit={(v) => editRow(j, { monthlySalary: v })} />
                    </td>
                    <td className="num">{full(l.count * l.monthlySalary * 12 * (1 + (l.omani ? i.socialOmani : i.socialExpat + i.expatOverhead)))}</td>
                    <td>
                      <button className="btn sm ghost" aria-label={`Remove ${l.role}`} onClick={() => setLabour(labour.filter((_, x) => x !== j))}>
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>
                    <b>Total</b>
                  </td>
                  <td className="num">
                    <b>{heads}</b>
                  </td>
                  <td>{pct(heads ? omaniHeads / heads : 0, 0)}</td>
                  <td />
                  <td className="num">
                    <b>{full(labourAnnual(i))}</b>
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn sm" onClick={() => setLabour([...labour, { role: 'New role', count: 1, monthlySalary: Math.max(minWage, 500), omani: true }])}>
              + Add role
            </button>
            {spec.labourEdit && (
              <button className="btn sm ghost" onClick={() => update((s) => ({ ...s, labourEdit: undefined }))}>
                ↺ Back to suggested staffing
              </button>
            )}
            <ProvBadge prov={b.prov.labour} />
          </div>
          {labour.some((l) => l.omani && l.count > 0 && l.monthlySalary < minWage) && <Note tone="bad">An Omani salary is below the legal minimum wage of OMR {minWage}/month.</Note>}
          <div className="sgrid" style={{ marginTop: 8 }}>
            {F('socialOmani', 'Employer social insurance – Omani', '%', 'The share of an Omani employee’s pay the employer must contribute under the Social Protection Law, job-security fund included.', { frac: true })}
            {F('labourEscalation', 'Yearly salary increase – Omani staff', '%/yr', 'The yearly pay rise private employers must give Omani staff — 2 to 5% of basic salary depending on their performance rating, as set by Ministerial Decision 317/2025.', { frac: true })}
            {F('expatOverhead', 'Expatriate overhead', '% of salary', 'The added cost of employing non-Omani staff: housing, flights home, visas and end-of-service payments.', { frac: true })}
            {F('adminPctOfLabour', 'Plant overhead & administration', '% of labour', 'Running costs for the business itself rather than the plant: offices, HR, IT, security and management.', { frac: true })}
          </div>
          <div className="tiny muted" style={{ marginTop: 6 }}>
            Salary context: Omani minimum wage OMR {minWage}/month. NCSI 2025: 42.4% of insured private-sector Omanis earn RO 325–400 basic and 66.5% earn below RO 600. Labour cost per {i.unit}: OMR {fmtPrice(prod > 0 ? labourAnnual(i) / prod : 0)}.
          </div>
          {turton.applicable && (
            <Note>
              <b>Operator check (Turton et al., Alkhayat–Gerrard correlation):</b> N<sub>OL</sub> = (6.29 + 31.7·P² + 0.23·N<sub>np</sub>)<sup>0.5</sup> with P = {turton.P} solids-handling steps and N<sub>np</sub> = {turton.Nnp} non-particulate steps ({turton.counted.join(', ')}) gives {turton.perShift.toFixed(1)} operators per shift ≈ <b>{turton.total} operators</b> for continuous operation (×4.5). Your plan has {labour.filter((l) => /operat/i.test(l.role)).reduce((s, l) => s + l.count, 0)} in operator roles.
            </Note>
          )}
        </Step>

        <Step n={5} title="Raw materials & utilities" sub="consumption per unit and Omani tariffs">
          <div className="sgrid">
            {i.rawMaterials.flatMap((rm, j) => [
              F(`rawMaterials.${j}.price`, `${rm.name} – price`, `OMR/${rm.unit}`, 'What you pay per unit once it has been delivered, before VAT. Swap this for an actual supplier quotation as soon as you have one.', { prov: rm.prov, step: 0.001 }),
              F(`rawMaterials.${j}.qtyPerUnit`, `${rm.name} – use`, `${rm.unit}/${i.unit}`, 'How much of this input is used to make one unit of product, taken from the material balance on the Technical page.', { prov: rm.prov, step: 0.001 }),
            ])}
            {F('electricityKwhPerUnit', 'Electricity use', `kWh/${i.unit}`, 'Electricity drawn per unit of product, taken from the energy balance or your own process simulation.', { step: 0.01 })}
            {F('electricityPrice', 'Electricity price', 'OMR/kWh', <>Starting point: {(b.prov.electricityPrice?.note ?? 'APSR tariff').replace(/\.$/, '')}. For comparison, the general non-residential grid rate is {val('elec.nonres').toFixed(3)} OMR/kWh (APSR 2025).</>, { step: 0.0001 })}
            {i.waterM3PerUnit > 0 && F('waterM3PerUnit', 'Water use', `m³/${i.unit}`, 'Water drawn for the process itself and for cooling make-up.', { step: 0.001 })}
            {i.waterM3PerUnit > 0 && F('waterPrice', 'Water price', 'OMR/m³', <>Starting point: {(b.prov.waterPrice?.note ?? 'Nama tariff').replace(/\.$/, '')}. For comparison, Nama's general non-residential rate is {val('water.nonres').toFixed(3)} OMR/m³.</>, { step: 0.001 })}
            <GasPanel inline />
          </div>
        </Step>

        <Step n={6} title="Investment" sub="equipment and other capital costs">
          <div className="sgrid">
            {!spec.equipmentEdit?.length && F('equipmentCost', 'Delivered equipment cost (E)', 'OMR', 'What it costs to buy the main equipment and get it delivered to site. Every other cost in the plant is scaled from this figure using Peters et al. factors (see Capital expenditure). Enter one combined total here, or break it down piece by piece in the equipment list below.')}
            {!spec.equipmentEdit?.length && F('importedEquipmentShare', 'Imported equipment share', '%', 'The portion of equipment sourced from outside the GCC. Customs duty applies to that portion unless your zone is exempt.', { frac: true })}
            {F('sitePrep', 'Site preparation', 'OMR', 'One-off groundwork before construction begins: levelling the plot, fencing it and building access roads.')}
            {F('workingCapitalPct', 'Working capital', '% of FCI', 'Cash held up in inventory and in money customers owe you. Peters et al. suggest 10–20% of FCI for process plants.', { frac: true })}
          </div>
          <details className="equip-details" open={!!spec.equipmentEdit?.length}>
            <summary><b>Equipment list</b> <span className="small muted">– {spec.equipmentEdit?.length ? `your list, ${spec.equipmentEdit.length} items` : 'itemise the equipment cost (optional)'}</span></summary>
            <EquipmentList />
          </details>
          <div className="tiny muted" style={{ marginTop: 6 }}>
            Result: FCI {omr(r.capex.fci)} OMR (FCI/E = {(r.capex.fci / Math.max(1, r.capex.equipment)).toFixed(2)}), TCI {omr(k.tci)} OMR.
          </div>
        </Step>

        <Step n={7} title="Construction & loan repayment schedule" sub={`${i.constructionYears} yr to build · ${i.graceYears} yr grace · ${i.loanTenor} yr to repay · ${i.lifetime} yr operation`} open>
          <div className="sgrid">
            {F('constructionYears', 'Construction period', 'years', 'How long design, procurement and building take before the plant starts producing. Capital goes out across these years on an S-shaped curve, and the suggested length grows with the size of the investment — 2 years from OMR 20 M, 3 years from OMR 150 M.', { min: 1, max: 6, step: 1 })}
            <Field label="Grace period (interest only)" unit="years" help="How many years after start-up the loan sits interest-only, before you start repaying the principal. Interest built up during construction is settled each year." value={i.graceYears} changed={spec.financing.grace !== null} onCommit={(v) => update((s) => ({ ...s, financing: { ...s.financing, grace: Math.min(5, Math.max(0, Math.round(v))) } }))} onReset={() => update((s) => ({ ...s, financing: { ...s.financing, grace: null } }))} min={0} max={5} step={1} />
            <Field label="Loan repayment period" unit="years" help="How many years of equal instalments — principal plus interest — it takes to clear the loan once the grace period is over." value={i.loanTenor} changed={spec.financing.tenor !== null} onCommit={(v) => update((s) => ({ ...s, financing: { ...s.financing, tenor: Math.max(1, Math.round(v)) } }))} onReset={() => update((s) => ({ ...s, financing: { ...s.financing, tenor: null } }))} min={1} max={25} step={1} />
            <Field label="Operating life" unit="years" help="How many years of operation the analysis covers, matching the expected working life of the main equipment." value={i.lifetime} changed={spec.lifetime !== null} onCommit={(v) => update((s) => ({ ...s, lifetime: Math.round(Math.min(40, Math.max(3, v))) }))} onReset={() => update((s) => ({ ...s, lifetime: null }))} min={3} max={40} step={1} />
          </div>
          <ScheduleTimeline />
        </Step>

        <Step n={8} title="Financing & economic assumptions" sub="loan, required return, tax incentives">
          <div className="sgrid">
            <Field label="Bank loan share" unit="%" frac help="The portion of the investment covered by a bank loan. The owners fund the rest as equity." value={i.debtFraction} prov={b.prov.debtFraction} changed={spec.financing.debtFraction !== null} onCommit={(v) => update((s) => ({ ...s, financing: { ...s.financing, debtFraction: Math.min(0.9, Math.max(0, v)) } }))} onReset={() => update((s) => ({ ...s, financing: { ...s.financing, debtFraction: null } }))} />
            {F('interestRate', 'Loan interest rate', '%/yr', 'The typical Omani bank lending rate reported by NCSI, with an added margin for project risk.', { frac: true })}
            {F('costOfEquity', "Owners' required return", '%/yr', 'What the owners expect to earn for the risk they are taking. The suggested figure is built from CAPM: the CBO policy rate, plus beta times Oman\'s equity risk premium (Damodaran 2026), plus an extra premium for a small project.', { frac: true })}
            <Field
              label="Discount rate (MARR)"
              unit="%/yr"
              frac
              help={`The lowest return the project must clear for NPV to make sense. Keep it at the WACC (${pct(k.wacc)}) unless your investor has set their own hurdle rate.`}
              value={k.discountRate}
              changed={spec.overrides.discountRateOverride?.by === 'user'}
              onCommit={(v) => setOverride('discountRateOverride', v, 'user')}
              onReset={() => clearOverride('discountRateOverride')}
            />
            {F('costEscalation', 'Yearly cost increase', '%/yr', 'The general pace at which costs are expected to rise, based on the CBO\'s inflation outlook.', { frac: true })}
          </div>
          <div className="stack" style={{ marginTop: 10 }}>
            <label className="check">
              <input type="checkbox" checked={spec.incentives.industrialCustomsExemption} onChange={(e) => update((s) => ({ ...s, incentives: { ...s.incentives, industrialCustomsExemption: e.target.checked } }))} /> Apply the industrial-licence customs exemption on machinery and raw materials (needs Oman Customs approval)
            </label>
            <label className="check">
              <input type="checkbox" checked={spec.incentives.optionalEstateHoliday} onChange={(e) => update((s) => ({ ...s, incentives: { ...s.incentives, optionalEstateHoliday: e.target.checked } }))} /> Apply the optional 5-year industrial-estate tax exemption (needs Tax Authority confirmation)
            </label>
            <label className="check">
              <input type="checkbox" checked={spec.incentives.conservative} onChange={(e) => update((s) => ({ ...s, incentives: { ...s.incentives, conservative: e.target.checked } }))} /> Conservative case: ignore all incentives
            </label>
          </div>
        </Step>
      </div>

      <aside className="setup-side">
        <div className={`decision ${tone}`} style={{ flexDirection: 'column', gap: 4 }}>
          <div className="small muted">Live result {stale ? '(recalculating…)' : ''}</div>
          <div className="cls">{analysis.decision.cls}</div>
          <div className="small">{analysis.decision.reasons[0]}</div>
        </div>
        <table className="t compact">
          <tbody>
            <tr><td>Total investment (TCI)</td><td className="num">{omr(k.tci)}</td></tr>
            <tr><td>Revenue / yr</td><td className="num">{omr(k.revenue)}</td></tr>
            <tr><td>Net profit / yr</td><td className={`num ${k.netProfit < 0 ? 'neg' : ''}`}>{omr(k.netProfit)}</td></tr>
            <tr><td>NPV</td><td className={`num ${k.npv < 0 ? 'neg' : ''}`}>{omr(k.npv)}</td></tr>
            <tr title="IRR is the yearly return the project earns on its money. The minimum required return (WACC) is what the lenders and shareholders expect. The project creates value only if its return is higher.">
              <td>
                Project return (IRR)
                <div className="tiny muted">must beat the minimum {pct(k.discountRate)} (WACC)</div>
              </td>
              <td className={`num ${k.irr === null || k.irr < k.discountRate ? 'neg' : ''}`}>{pct(k.irr)} {k.irr !== null && (k.irr >= k.discountRate ? '✓' : '✗')}</td>
            </tr>
            <tr><td>Payback</td><td className="num">{yrs(k.paybackSimple)}</td></tr>
            <tr title="Profit margin = (selling price − full cost to make one unit) ÷ selling price. The unit cost includes materials, utilities, staff, maintenance, overheads and depreciation.">
              <td>
                Profit margin per {i.unit}
                <div className="tiny muted">
                  sell {fmtPrice(i.price)} − cost {fmtPrice(k.unitCost)}
                </div>
              </td>
              <td className={`num ${i.price - k.unitCost < 0 ? 'neg' : ''}`}>
                {fmtPrice(i.price - k.unitCost)} ({i.price > 0 ? pct((i.price - k.unitCost) / i.price, 0) : '—'})
              </td>
            </tr>
            <tr><td>Minimum selling price</td><td className="num">{k.msp === null ? '—' : fmtPrice(k.msp)}</td></tr>
            <tr><td>Chance of profit</td><td className="num">{pct(analysis.mc.probPositive, 0)}</td></tr>
          </tbody>
        </table>
        <div className="tiny muted">All amounts in OMR. {Object.values(spec.overrides).filter((o) => o.by === 'user').length + (spec.labourEdit ? 1 : 0) + (spec.capacity !== null ? 1 : 0)} values set by you.</div>
        <button className="btn primary" onClick={() => go('dashboard')}>
          Step 3 – see the full result →
        </button>
      </aside>
    </div>
  );
}
