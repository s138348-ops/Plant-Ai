// Offline "define my own product": lets any business idea be modelled without live AI.
// The user's figures replace the base industry's price, capacity, equipment, materials and electricity.
import { useState } from 'react';
import { buildUserTemplate, type MyProduct, type Template } from '../data/templates';

export default function MyProductForm({ base, idea, onApply }: { base: Template; idea: string; onApply: (t: Template) => void }) {
  const [p, setP] = useState<MyProduct>({
    name: idea.slice(0, 60),
    unit: base.unit,
    price: base.price,
    capacity: base.capacityRef,
    equipmentCost: base.equipmentCostRef,
    materialCost: base.rawMaterials.reduce((s, r) => s + r.qtyPerUnit * r.price, 0),
    kwhPerUnit: base.electricityKwhPerUnit,
    market: base.market,
  });
  const set = (k: keyof MyProduct, v: string) => setP((o) => ({ ...o, [k]: k === 'name' || k === 'unit' || k === 'market' ? v : Number(v) }));
  const ok = p.name.trim() && p.unit.trim() && p.price > 0 && p.capacity > 0 && p.equipmentCost >= 0 && p.materialCost >= 0;
  const num = (k: keyof MyProduct, label: string, unit: string, step = 'any') => (
    <label className="myp-field">
      <span>{label}</span>
      <span className="myp-in">
        <input type="number" min={0} step={step} value={String(p[k])} onChange={(e) => set(k, e.target.value)} />
        <em>{unit}</em>
      </span>
    </label>
  );
  return (
    <details className="myp">
      <summary>My product is different – define it with my own figures</summary>
      <p className="small muted">
        Works without AI. First pick the closest industry in the list above (now “{base.name}”) – for example a food plant for a distillery, or a café for a shop. Its staff, cost factors, maintenance and diagram are kept, and your figures below replace its price, size, equipment cost, materials and electricity. Values are labelled “Customer”.
      </p>
      <div className="myp-grid">
        <label className="myp-field">
          <span>Product name</span>
          <input type="text" value={p.name} maxLength={80} onChange={(e) => set('name', e.target.value)} />
        </label>
        <label className="myp-field">
          <span>Unit you sell in</span>
          <input type="text" value={p.unit} maxLength={20} placeholder="t, kL, piece, room-night…" onChange={(e) => set('unit', e.target.value)} />
        </label>
        {num('price', 'Selling price (ex-VAT)', `OMR/${p.unit || 'unit'}`)}
        {num('capacity', 'Capacity', `${p.unit || 'units'}/yr`)}
        {num('equipmentCost', 'Delivered equipment cost', 'OMR')}
        {num('materialCost', 'Materials & inputs', `OMR/${p.unit || 'unit'}`)}
        {num('kwhPerUnit', 'Electricity use', `kWh/${p.unit || 'unit'}`)}
        <label className="myp-field">
          <span>Main market</span>
          <select value={p.market} onChange={(e) => set('market', e.target.value)}>
            <option value="local">Local customers</option>
            <option value="domestic">Oman-wide</option>
            <option value="export">Export</option>
          </select>
        </label>
      </div>
      <div className="row">
        <button className="btn primary" disabled={!ok} onClick={() => onApply(buildUserTemplate(base, p))}>
          Build my product
        </button>
        <span className="small muted">Equipment cost = what the machines cost delivered to site; installation, buildings and engineering are added by the model.</span>
      </div>
    </details>
  );
}
