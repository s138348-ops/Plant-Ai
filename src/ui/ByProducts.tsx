import { source } from '../data/db';
import { assessByProducts, type ByVerdict } from '../engine/byproducts';
import { omr, pct, price } from '../lib/format';
import { useProject } from '../state';
import { Empty, Panel } from './components';

const VERDICT: Record<ByVerdict, { label: string; tone: 'good' | 'warn' | 'bad' }> = {
  counted: { label: 'Sellable · counted in revenue', tone: 'good' },
  buyer_needed: { label: 'Sellable with a buyer · not counted yet', tone: 'warn' },
  not_sellable: { label: 'Not sellable · disposal', tone: 'bad' },
};

export default function ByProductsPanel() {
  const { analysis, setOverride, clearOverride, spec } = useProject();
  const i = analysis.result.inputs;
  const a = assessByProducts(i);
  return (
    <Panel
      title="By-products"
      sub={a.rows.length && a.totalRevenue === 0 ? 'No by-product is counted in revenue yet – see below whether each one could be sold' : a.rows.length ? `Sold by-products add ${omr(a.totalRevenue)} OMR/yr (${pct(a.productRevenue > 0 ? a.totalRevenue / a.productRevenue : 0)} of product revenue) and ${omr(a.totalNpvAdded)} OMR to NPV` : 'What the plant produces besides its main product'}
    >
      {!a.rows.length ? (
        <Empty>This process has no by-product in its archetype. If yours has one, add its price under Advanced inputs.</Empty>
      ) : (
        <div className="byp-grid">
          {a.rows.map((r) => {
            const v = VERDICT[r.verdict];
            const key = `byProducts.${r.index}.price`;
            const mine = spec.overrides[key]?.by === 'user';
            return (
              <article key={r.name} className={`byp ${v.tone}`}>
                <header>
                  <span className={`byp-tag ${v.tone}`}>{v.label}</span>
                  <h4>{r.name}</h4>
                  <div className="small muted">
                    {omr(r.qtyPerYear)} {r.unit}/yr at steady state
                  </div>
                </header>
                {r.verdict === 'counted' && (
                  <dl className="byp-figs">
                    <div><dt>Price used</dt><dd>{price(r.price)} <small>OMR/{r.unit}</small></dd></div>
                    <div><dt>Adds to revenue</dt><dd>{omr(r.revenuePerYear)} <small>OMR/yr</small></dd></div>
                    <div><dt>Adds to NPV</dt><dd>{omr(r.npvAdded)} <small>OMR</small></dd></div>
                  </dl>
                )}
                {r.verdict === 'buyer_needed' && r.potentialRevenue !== undefined && (
                  <dl className="byp-figs">
                    <div><dt>Market value</dt><dd>{price(r.marketPrice!)}–{price(r.marketPriceHigh!)} <small>OMR/{r.unit}</small></dd></div>
                    <div><dt>Could add to revenue</dt><dd>{omr(r.potentialRevenue)} <small>OMR/yr</small></dd></div>
                    <div><dt>Could add to NPV</dt><dd>{omr(r.potentialNpv ?? 0)} <small>OMR</small></dd></div>
                  </dl>
                )}
                {r.market && (
                  <p className="small">
                    <b>Buyers:</b> {r.market.buyers} <b>Conditions:</b> {r.market.conditions}
                  </p>
                )}
                {r.verdict === 'not_sellable' && <p className="small">No market identified in the database. Budget for disposal; enter a price under Advanced inputs if you have a buyer.</p>}
                <div className="row byp-foot">
                  {r.sources.length > 0 && (
                    <span className="tiny muted">
                      Source: {r.sources.map((s) => source(s)?.publisher ?? s).join('; ')}
                    </span>
                  )}
                  {r.verdict === 'buyer_needed' && r.marketPrice !== undefined && (
                    <button className="btn sm" onClick={() => setOverride(key, Math.round(r.marketPrice! * 100) / 100, 'user', { note: 'Customer counts this by-product as sold at the low end of the cited market value; requires a signed offtake.', sources: r.sources })}>
                      Count as sold at {price(r.marketPrice)} OMR/{r.unit}
                    </button>
                  )}
                  {mine && (
                    <button className="btn sm ghost" onClick={() => clearOverride(key)}>
                      Undo
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p className="tiny muted" style={{ marginTop: 10 }}>
        Preliminary estimate. A by-product is counted only when the project gives it a price; potential sales are shown separately and change nothing until you choose to count them.
      </p>
    </Panel>
  );
}
