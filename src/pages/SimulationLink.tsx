// Link to process simulation: the user enters stream and utility results from Aspen HYSYS / Aspen Plus
// (or any simulator / hand calculation) and the platform converts them into per-unit consumptions that
// replace the archetype's screening values. Every applied value is stored as a customer override with a note.
import { useState } from 'react';
import { full } from '../lib/format';
import { useProject } from '../state';
import { Note, Panel } from '../ui/components';

const KWH_TO_MMBTU = 3412.14 / 1e6; // 1 kWh = 3,412.14 Btu

export default function SimulationLink() {
  const { analysis, setOverride, update } = useProject();
  const i = analysis.result.inputs;
  const massUnit = i.unit === 't' ? 1000 : i.unit === 'kg' ? 1 : 0; // kg per product unit
  const [v, setV] = useState<Record<string, string>>({});
  const [done, setDone] = useState('');
  if (!massUnit)
    return (
      <Panel title="Link to process simulation (Aspen HYSYS / Aspen Plus)">
        <div className="small muted">Available for products measured in tonnes or kilograms. This project's product unit is “{i.unit}”, so enter consumptions per unit directly in the project form.</div>
      </Panel>
    );
  const num = (k: string) => {
    const x = Number(v[k]);
    return v[k] !== undefined && v[k] !== '' && Number.isFinite(x) && x >= 0 ? x : null;
  };
  const productKgH = num('product');
  const unitsPerH = productKgH ? productKgH / massUnit : 0;
  const rms = i.rawMaterials.map((rm, j) => ({ rm, j, kgPerUnit: rm.unit === 't' ? 1000 : rm.unit === 'kg' ? 1 : 0 })).filter((x) => x.kgPerUnit > 0);

  const preview: { key: string; label: string; value: number; unit: string; current: number }[] = [];
  if (unitsPerH > 0) {
    for (const { rm, j, kgPerUnit } of rms) {
      const f = num(`rm${j}`);
      if (f !== null) preview.push({ key: `rawMaterials.${j}.qtyPerUnit`, label: `${rm.name} consumption`, value: f / kgPerUnit / unitsPerH, unit: `${rm.unit}/${i.unit}`, current: rm.qtyPerUnit });
    }
    const kw = num('power');
    if (kw !== null) preview.push({ key: 'electricityKwhPerUnit', label: 'Electricity', value: kw / unitsPerH, unit: `kWh/${i.unit}`, current: i.electricityKwhPerUnit });
    const duty = num('fuel');
    if (duty !== null) preview.push({ key: 'gasMMBtuPerUnit', label: 'Fuel gas (fired duty, LHV)', value: (duty * KWH_TO_MMBTU) / unitsPerH, unit: `MMBtu/${i.unit}`, current: i.gasMMBtuPerUnit });
    const w = num('water');
    if (w !== null) preview.push({ key: 'waterM3PerUnit', label: 'Make-up water', value: w / unitsPerH, unit: `m³/${i.unit}`, current: i.waterM3PerUnit });
  }
  const annualFromSim = productKgH ? (productKgH * i.operatingHours) / massUnit : 0;
  const note = 'From process simulation results (Aspen HYSYS/Plus or equivalent) entered by the customer.';

  const apply = (withCapacity: boolean) => {
    for (const p of preview) setOverride(p.key, p.value, 'user', { note, confidence: 'high' });
    if (withCapacity && annualFromSim > 0) update((s) => ({ ...s, capacity: annualFromSim }));
    setDone(`Applied ${preview.length} value${preview.length === 1 ? '' : 's'}${withCapacity ? ' and the design capacity' : ''}. They are now labelled “Customer” with the note “from process simulation”.`);
  };

  // A plain render helper (not a component), so inputs keep focus while typing.
  const In = (k: string, label: string, unit: string) => (
    <div className="sfield" key={k}>
      <label className="small">{label}</label>
      <div className="sfield-in">
        <input type="number" min={0} step="any" value={v[k] ?? ''} onChange={(e) => setV((o) => ({ ...o, [k]: e.target.value }))} aria-label={label} />
        <span className="unit">{unit}</span>
      </div>
    </div>
  );

  return (
    <Panel title="Link to process simulation (Aspen HYSYS / Aspen Plus)" sub="Replace the screening-level balances with your own simulation results">
      <div className="stack">
        <div className="small">
          Enter the stream table and utility summary of your converged simulation at design conditions. The platform converts them to consumption per {i.unit} of product (specific consumption = stream rate ÷ product rate) and uses them in the OPEX and cash-flow model.
        </div>
        <div className="sgrid">
          {In('product', `Product stream (${i.productName})`, 'kg/h')}
          {rms.map(({ rm, j }) => In(`rm${j}`, `Feed: ${rm.name}`, 'kg/h'))}
          {In('power', 'Total electrical power (pumps, compressors, drives)', 'kW')}
          {In('fuel', 'Fired heater / boiler fuel duty (fuel LHV input)', 'kW')}
          {In('water', 'Process + cooling-tower make-up water', 'm³/h')}
        </div>
        {preview.length > 0 && (
          <div className="table-wrap">
            <table className="t compact">
              <thead>
                <tr><th>Model input</th><th className="num">Current</th><th className="num">From simulation</th><th>Unit</th></tr>
              </thead>
              <tbody>
                {preview.map((p) => (
                  <tr key={p.key}>
                    <td>{p.label}</td>
                    <td className="num">{p.current.toPrecision(4)}</td>
                    <td className="num"><b>{p.value.toPrecision(4)}</b></td>
                    <td>{p.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {productKgH ? (
          <div className="small muted">
            Product rate {full(productKgH, 1)} kg/h × {full(i.operatingHours)} h/yr = {full(annualFromSim)} {i.unit}/yr (design capacity in the model: {full(i.capacity)} {i.unit}/yr).
          </div>
        ) : null}
        <div className="row">
          <button className="btn primary" disabled={preview.length === 0} onClick={() => apply(false)}>
            Apply to the model
          </button>
          <button className="btn" disabled={preview.length === 0 || annualFromSim <= 0} onClick={() => apply(true)}>
            Apply and set capacity from the simulation
          </button>
        </div>
        {done && <Note tone="good">{done}</Note>}
        <div className="tiny muted">Conversions: fuel 1 kWh = 3,412 Btu (enter the fuel energy input, not the absorbed duty, or divide by the heater efficiency); utilities other than power, fuel and water (steam, refrigeration, cooling water circulation) should be converted to these or entered as other variable costs in Expert mode.</div>
      </div>
    </Panel>
  );
}
