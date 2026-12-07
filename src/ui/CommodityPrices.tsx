import { useState } from 'react';
import { allDatapoints, source, val } from '../data/db';
import { price } from '../lib/format';
import { useProject } from '../state';
import { Panel } from './components';

/** World commodity prices from the cited database, converted at the OMR peg, with a one-click
 *  "use as my selling price" when the units match the project's product unit. */
export default function CommodityPrices() {
  const { analysis, setOverride, clearOverride, spec } = useProject();
  const unit = analysis.result.inputs.unit;
  const [q, setQ] = useState('');
  const fx = val('fx.usd_omr');
  const rows = allDatapoints()
    .filter((d) => d.category === 'commodity')
    .filter((d) => !q || `${d.label} ${d.id}`.toLowerCase().includes(q.toLowerCase()));
  const src = source('wb_pink_2026_10');
  const mine = spec.overrides.price?.by === 'user' && spec.overrides.price.note?.startsWith('World price');
  return (
    <Panel
      title="World commodity prices"
      sub={`${rows.length} products · ${src?.publisher ?? ''}, September 2026 averages · converted at ${fx} OMR/USD (CBO peg)`}
      actions={<input type="search" placeholder="Search: urea, aluminium, wheat…" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 230 }} aria-label="Search commodities" />}
      flush
    >
      <div className="table-wrap" style={{ maxHeight: 420 }}>
        <table className="t compact">
          <thead>
            <tr>
              <th>Product</th>
              <th className="num">World price</th>
              <th className="num">In OMR</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => {
              const per = d.unit.replace('USD/', '');
              const omrV = d.value * fx;
              const usable = per === unit;
              return (
                <tr key={d.id}>
                  <td>
                    {d.label.replace(' (world price, Sep 2026)', '')}
                    {d.notes && !d.notes.startsWith('World Bank monthly') && <div className="tiny muted">{d.notes}</div>}
                  </td>
                  <td className="num">
                    {d.value.toLocaleString('en-US')} <span className="muted">{d.unit}</span>
                  </td>
                  <td className="num">
                    {price(omrV)} <span className="muted">OMR/{per}</span>
                  </td>
                  <td className="num">
                    {usable && (
                      <button className="btn sm" onClick={() => setOverride('price', Math.round(omrV * 100) / 100, 'user', { note: `World price: ${d.label}, ${d.value} ${d.unit} × ${fx} (World Bank Pink Sheet). Adjust for freight, quality and contract terms.`, sources: d.sources, confidence: 'medium' })}>
                        Use as my price
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="row" style={{ padding: '12px 18px', justifyContent: 'space-between' }}>
        <span className="tiny muted">World benchmark prices, not Omani ex-works quotes: deduct freight to the buyer's market and adjust for quality. Products not listed (polymers, ammonia, cement, steel) have no free official benchmark – enter a supplier or buyer quote.</span>
        {mine && (
          <button className="btn sm ghost" onClick={() => clearOverride('price')}>
            Undo price
          </button>
        )}
      </div>
    </Panel>
  );
}
