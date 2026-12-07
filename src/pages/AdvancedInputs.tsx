import { useState } from 'react';
import { reviewAssumptions, type Proposal } from '../ai/agents';
import { LOCATIONS } from '../data/db';
import { getPath } from '../engine/builder';
import { full, pct, price as fmtPrice } from '../lib/format';
import { t } from '../lib/i18n';
import { useProject } from '../state';
import { ClassBadge, NumInput, Note, Panel, ProvBadge, Seg, Spinner } from '../ui/components';

interface Row { key: string; label: string; unit: string; frac?: boolean; provKey?: string }

export function inputGroups(unit: string, rm: { name: string; unit: string }[], labour: { role: string; omani: boolean }[], by: { name: string; unit: string }[]): { group: string; rows: Row[] }[] {
  return [
    { group: 'Production & market', rows: [
      { key: 'price', label: 'Selling price (ex-VAT)', unit: `OMR/${unit}` },
      { key: 'utilisation', label: 'Steady-state utilisation', unit: '%', frac: true },
      { key: 'salesFraction', label: 'Saleable share of production', unit: '%', frac: true },
      { key: 'operatingHours', label: 'Operating hours', unit: 'h/yr' },
      { key: 'marketingPctRevenue', label: 'Selling & marketing', unit: '% revenue', frac: true },
      ...by.map((b, k) => ({ key: `byProducts.${k}.price`, label: `By-product: ${b.name}`, unit: `OMR/${b.unit}` })),
    ] },
    { group: 'Capital cost', rows: [
      { key: 'equipmentCost', label: 'Delivered equipment cost (E)', unit: 'OMR' },
      { key: 'importedEquipmentShare', label: 'Imported share of equipment', unit: '%', frac: true },
      { key: 'landArea', label: 'Plot area', unit: 'm²' },
      { key: 'sitePrep', label: 'Site preparation (one-off)', unit: 'OMR' },
      { key: 'startupPct', label: 'Start-up expenses', unit: '% FCI', frac: true },
      { key: 'workingCapitalPct', label: 'Working capital', unit: '% FCI', frac: true },
      { key: 'salvagePct', label: 'Salvage value', unit: '% depreciable', frac: true },
    ] },
    { group: 'Raw materials', rows: rm.flatMap((r, k) => [
      { key: `rawMaterials.${k}.price`, label: `${r.name} – price`, unit: `OMR/${r.unit}`, provKey: `rawMaterials.${k}` },
      { key: `rawMaterials.${k}.qtyPerUnit`, label: `${r.name} – consumption`, unit: `${r.unit}/${unit}`, provKey: `rawMaterials.${k}` },
    ]) },
    { group: 'Utilities & logistics', rows: [
      { key: 'electricityPrice', label: 'Electricity tariff', unit: 'OMR/kWh' },
      { key: 'electricityKwhPerUnit', label: 'Electricity use', unit: `kWh/${unit}` },
      { key: 'waterPrice', label: 'Water tariff', unit: 'OMR/m³' },
      { key: 'waterM3PerUnit', label: 'Water use', unit: `m³/${unit}` },
      { key: 'gasPriceUsd', label: 'Natural gas price', unit: 'USD/MMBtu' },
      { key: 'gasMMBtuPerUnit', label: 'Gas use', unit: `MMBtu/${unit}` },
      { key: 'fuelPrice', label: 'Diesel price', unit: 'OMR/L' },
      { key: 'consumablesPerUnit', label: 'Consumables', unit: `OMR/${unit}` },
      { key: 'packagingPerUnit', label: 'Packaging', unit: `OMR/${unit}` },
      { key: 'transportKmToMarket', label: 'Road distance to market/port', unit: 'km' },
      { key: 'freightRate', label: 'Road freight rate', unit: 'OMR/t·km' },
    ] },
    { group: 'Labour & fixed costs', rows: [
      ...labour.flatMap((l, k) => [
        { key: `labour.${k}.count`, label: `${l.role} – headcount`, unit: 'persons', provKey: 'labour' },
        { key: `labour.${k}.monthlySalary`, label: `${l.role} – salary (${l.omani ? 'Omani' : 'expat'})`, unit: 'OMR/month', provKey: 'labour' },
      ]),
      { key: 'maintenancePct', label: 'Maintenance', unit: '% FCI/yr', frac: true },
      { key: 'insurancePct', label: 'Insurance', unit: '% FCI/yr', frac: true },
      { key: 'landRentPerM2', label: 'Land lease rate', unit: 'OMR/m²/yr' },
      { key: 'adminPctOfLabour', label: 'Plant overhead & admin', unit: '% labour', frac: true },
      { key: 'licencesAnnual', label: 'Licences & permits', unit: 'OMR/yr' },
      { key: 'otherFixedAnnual', label: 'Other fixed costs', unit: 'OMR/yr' },
    ] },
    { group: 'Finance & tax', rows: [
      { key: 'interestRate', label: 'Loan interest rate', unit: '%', frac: true },
      { key: 'costOfEquity', label: 'Cost of equity', unit: '%', frac: true },
      { key: 'priceEscalation', label: 'Price escalation', unit: '%/yr', frac: true },
      { key: 'costEscalation', label: 'Cost escalation', unit: '%/yr', frac: true },
      { key: 'citRate', label: 'Corporate income tax rate', unit: '%', frac: true },
      { key: 'taxHolidayYears', label: 'Tax holiday', unit: 'years' },
      { key: 'customsRate', label: 'Customs duty (non-GCC imports)', unit: '%', frac: true },
    ] },
  ];
}

export default function AdvancedInputs() {
  const { spec, analysis, update, setOverride, clearOverride, ai } = useProject();
  const b = analysis.built;
  const i = b.inputs;
  const [group, setGroup] = useState('Production & market');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{ proposals: Proposal[]; summary: string } | null>(null);
  const [err, setErr] = useState('');
  const groups = inputGroups(i.unit, i.rawMaterials, i.labour, i.byProducts);
  const rows = groups.find((g) => g.group === group)?.rows ?? [];
  const nOver = Object.values(spec.overrides).filter((o) => o.by === 'user').length;
  const nAi = Object.values(spec.overrides).filter((o) => o.by === 'ai').length;

  const runReview = async () => {
    setBusy(true);
    setErr('');
    try {
      setReview(await reviewAssumptions(spec));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title={t('Advanced inputs (optional overrides)')}
      sub={`${nOver} customer override(s), ${nAi} AI value(s). Customer values always take precedence; reset to return to the database/archetype value.`}
      actions={
        <button className="btn sm" disabled={busy || !ai || ai.mode === 'offline'} title={ai?.mode === 'offline' ? ai.detail : 'Ask Claude to review the estimated inputs'} onClick={runReview}>
          {busy ? <Spinner /> : null} AI: review assumptions
        </button>
      }
    >
      <div className="stack">
        <div className="grid g4">
          <div className="field">
            <label>{t('Capacity')} ({i.unit}/yr)</label>
            <div className="row">
              <NumInput value={i.capacity} min={0} onCommit={(v) => update((s) => ({ ...s, capacity: v }))} overridden={spec.capacity !== null} />
              <ProvBadge prov={b.prov.capacity} />
            </div>
            {spec.capacity !== null && (
              <button className="btn sm ghost" onClick={() => update((s) => ({ ...s, capacity: null }))}>
                {t('Let AI recommend')}
              </button>
            )}
          </div>
          <div className="field">
            <label>{t('Location')}</label>
            <select value={spec.locationId ?? ''} onChange={(e) => update((s) => ({ ...s, locationId: e.target.value || null }))}>
              <option value="">Archetype default ({b.location.name})</option>
              {LOCATIONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Debt share of investment</label>
            <div className="row">
              <NumInput value={Math.round(i.debtFraction * 100)} min={0} max={90} onCommit={(v) => update((s) => ({ ...s, financing: { ...s.financing, debtFraction: v / 100 } }))} overridden={spec.financing.debtFraction !== null} />
              <span className="small muted">%</span>
            </div>
          </div>
          <div className="field">
            <label>Loan tenor / grace (yr)</label>
            <div className="row">
              <NumInput width={70} value={i.loanTenor} min={1} max={25} onCommit={(v) => update((s) => ({ ...s, financing: { ...s.financing, tenor: Math.round(v) } }))} />
              <NumInput width={70} value={i.graceYears} min={0} max={5} onCommit={(v) => update((s) => ({ ...s, financing: { ...s.financing, grace: Math.round(v) } }))} />
            </div>
          </div>
          <div className="field">
            <label>Project life (operating years)</label>
            <NumInput value={i.lifetime} min={3} max={40} onCommit={(v) => update((s) => ({ ...s, lifetime: Math.round(v) }))} overridden={spec.lifetime !== null} />
          </div>
          <div className="field">
            <label>Incentives</label>
            <label className="check">
              <input type="checkbox" checked={spec.incentives.industrialCustomsExemption} onChange={(e) => update((s) => ({ ...s, incentives: { ...s.incentives, industrialCustomsExemption: e.target.checked } }))} /> Industrial-licence customs exemption
            </label>
            <label className="check">
              <input type="checkbox" checked={spec.incentives.optionalEstateHoliday} onChange={(e) => update((s) => ({ ...s, incentives: { ...s.incentives, optionalEstateHoliday: e.target.checked } }))} /> Optional 5-yr estate tax exemption
            </label>
            <label className="check">
              <input type="checkbox" checked={spec.incentives.conservative} onChange={(e) => update((s) => ({ ...s, incentives: { ...s.incentives, conservative: e.target.checked } }))} /> Conservative (no incentives)
            </label>
          </div>
        </div>

        {err && <Note tone="bad">{err}</Note>}
        {review && (
          <div className="stack">
            <Note>
              <b>AI review</b> (values are AI assumptions; accept only what you find reasonable): {review.summary || '—'}
            </Note>
            {review.proposals.length === 0 ? (
              <div className="small muted">No changes proposed.</div>
            ) : (
              <div className="table-wrap">
                <table className="t compact">
                  <thead>
                    <tr>
                      <th>Input</th>
                      <th className="num">Current</th>
                      <th className="num">AI proposal</th>
                      <th className="num">Range</th>
                      <th>Rationale</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {review.proposals.map((p) => (
                      <tr key={p.key}>
                        <td>
                          {p.label} <span className="muted tiny">{p.unit}</span>
                        </td>
                        <td className="num">{fmtPrice(p.current)}</td>
                        <td className="num">{fmtPrice(p.value)}</td>
                        <td className="num">
                          {fmtPrice(p.low)}–{fmtPrice(p.high)}
                        </td>
                        <td className="small">
                          {p.rationale} <span className="muted">({p.confidence})</span>
                        </td>
                        <td>
                          <button
                            className="btn sm"
                            onClick={() => {
                              setOverride(p.key, p.value, 'ai', { note: `AI review: ${p.rationale} Range ${p.low}–${p.high}.`, confidence: p.confidence });
                              setReview((r) => (r ? { ...r, proposals: r.proposals.filter((x) => x.key !== p.key) } : r));
                            }}
                          >
                            Accept
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <Seg value={group} onChange={setGroup} options={groups.filter((g) => g.rows.length).map((g) => ({ v: g.group, label: g.group }))} />
        <div className="table-wrap">
          <table className="t compact">
            <thead>
              <tr>
                <th>Parameter</th>
                <th className="num">Value</th>
                <th>Unit</th>
                <th>Data class</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const v = getPath(i, r.key);
                if (v === undefined || v === null) return null;
                const o = spec.overrides[r.key];
                const prov = b.prov[r.key] ?? (r.provKey ? (r.key.startsWith('rawMaterials') ? i.rawMaterials[Number(r.key.split('.')[1])]?.prov : b.prov[r.provKey]) : undefined);
                return (
                  <tr key={r.key}>
                    <td>{r.label}</td>
                    <td className="num">
                      <NumInput width={130} ariaLabel={r.label} value={r.frac ? v * 100 : v} min={0} overridden={o?.by === 'user'} onCommit={(nv) => setOverride(r.key, r.frac ? nv / 100 : nv, 'user', { note: 'Customer-provided value' })} />
                    </td>
                    <td className="small muted">{r.unit}</td>
                    <td>{o ? <ClassBadge cls={o.by === 'user' ? 'user' : 'ai'} /> : <ProvBadge prov={prov} />}</td>
                    <td>
                      {o && (
                        <button className="btn sm ghost" onClick={() => clearOverride(r.key)} title="Reset to database/archetype value">
                          Reset
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="tiny muted">
          Percent inputs are shown ×100. Discount rate = WACC from {pct(i.debtFraction, 0)} debt at {pct(i.interestRate)} and equity at {pct(i.costOfEquity)}. Values in OMR, ex-VAT. Equipment: {full(i.equipmentCost)} OMR.
        </div>
      </div>
    </Panel>
  );
}
