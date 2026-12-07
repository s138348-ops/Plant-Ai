// Natural gas / LPG / LNG as a raw material: supply route, Omani-market price, calorific value (LHV) and quantities.
// Used as a full panel (OPEX, Technical) and inline in the project form (step 5).
import { GAS_SUPPLY, gasDetails, gasPriceFor, isLpg, type GasSupply } from '../engine/gas';
import { full, price, qty } from '../lib/format';
import { useProject } from '../state';
import { NumInput, Panel, ProvBadge } from './components';

export default function GasPanel({ inline }: { inline?: boolean }) {
  const { spec, analysis, update, setOverride, clearOverride } = useProject();
  const i = analysis.result.inputs;
  const b = analysis.built;
  const g = gasDetails(i);
  const chosen: GasSupply = spec.gasSupply ?? 'pipeline';
  const choose = (s: GasSupply) => {
    for (const k of ['gasPriceUsd', 'gasLhv']) if (spec.overrides[k]?.by === 'user') clearOverride(k);
    update((o) => ({ ...o, gasSupply: s }));
  };
  const none = i.gasMMBtuPerUnit <= 0;
  const userSet = (k: string) => spec.overrides[k]?.by === 'user';
  const body = (
    <>
      <div className="gas-grid">
        <div>
          <div className="small muted" style={{ marginBottom: 6 }}>Type of gas and how it reaches the plant</div>
          <div className="gas-opts" role="radiogroup" aria-label="Gas type">
            {GAS_SUPPLY.map((o) => {
              const p = gasPriceFor(o.id);
              return (
                <label key={o.id} className={`gas-opt ${chosen === o.id ? 'on' : ''}`}>
                  <input type="radio" name={inline ? 'gas-supply-form' : 'gas-supply'} checked={chosen === o.id} onChange={() => choose(o.id)} />
                  <span>
                    <b>{o.label}</b>
                    <span className="tiny muted">
                      USD {p.usd.toFixed(2)}/MMBtu · {o.note}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {g.supply === 'diesel' && <div className="tiny muted" style={{ marginTop: 6 }}>This site has no confirmed gas pipeline, so heat is priced as diesel. Choose LPG or LNG if you will truck gas in.</div>}
        </div>
        <div className="gas-inputs">
          <label className="gas-in">
            <span>Gas needed</span>
            <span className="row" style={{ gap: 6, alignItems: 'center' }}>
              <NumInput width={110} ariaLabel="Gas use per unit" value={i.gasMMBtuPerUnit} min={0} step={0.01} overridden={userSet('gasMMBtuPerUnit')} onCommit={(v) => setOverride('gasMMBtuPerUnit', v, 'user', { note: 'Customer-provided gas use' })} />
              <span className="small muted">MMBtu per {i.unit} (HHV)</span>
            </span>
          </label>
          <label className="gas-in">
            <span>
              Heating value (LHV) <ProvBadge prov={b.prov.gasLhv} compact />
            </span>
            <span className="row" style={{ gap: 6, alignItems: 'center' }}>
              <NumInput width={110} ariaLabel="Lower heating value" value={g.lhvMJperKg} min={10} max={60} step={0.1} overridden={userSet('gasLhv')} onCommit={(v) => setOverride('gasLhv', v, 'user', { note: 'Customer-provided LHV (gas analysis)' })} />
              <span className="small muted">MJ/kg</span>
            </span>
          </label>
          <label className="gas-in">
            <span>
              Gas price <ProvBadge prov={b.prov.gasPriceUsd} compact />
            </span>
            <span className="row" style={{ gap: 6, alignItems: 'center' }}>
              <NumInput width={110} ariaLabel="Gas price" value={i.gasPriceUsd} min={0} step={0.01} overridden={userSet('gasPriceUsd')} onCommit={(v) => setOverride('gasPriceUsd', v, 'user', { note: 'Customer-provided gas price' })} />
              <span className="small muted">USD/MMBtu = {price(i.gasPriceUsd * 0.3845)} OMR/MMBtu</span>
            </span>
          </label>
          {(userSet('gasPriceUsd') || userSet('gasLhv') || userSet('gasMMBtuPerUnit')) && (
            <button className="btn small" type="button" onClick={() => ['gasPriceUsd', 'gasLhv', 'gasMMBtuPerUnit'].forEach((k) => userSet(k) && clearOverride(k))}>
              Reset gas values to database
            </button>
          )}
        </div>
      </div>
      <table className="t compact" style={{ marginTop: 10 }}>
        <thead>
          <tr><th>Gas</th><th className="num">Per {i.unit}</th><th className="num">Per year</th></tr>
        </thead>
        <tbody>
          <tr><td>Energy (HHV, as priced)</td><td className="num">{i.gasMMBtuPerUnit} MMBtu</td><td className="num">{qty(g.mmbtuYear)} MMBtu</td></tr>
          <tr><td>Energy (LHV, net)</td><td className="num">{qty(g.gjLhvPerUnit)} GJ</td><td className="num">{qty(g.gjLhvYear)} GJ</td></tr>
          <tr><td>Mass of gas</td><td className="num">{qty(g.kgPerUnit)} kg</td><td className="num">{qty(g.tonnesYear)} t</td></tr>
          {g.sm3PerDay !== null && <tr><td>Volume (≈ 0.75 kg/Sm³)</td><td className="num">{qty(g.kgPerUnit / 0.75)} Sm³</td><td className="num">{qty(g.sm3PerDay * 365)} Sm³ ({g.mmscfd!.toFixed(2)} MMSCFD)</td></tr>}
          <tr><td>Price per tonne of gas</td><td className="num" colSpan={2}>{full(g.priceOmrPerT)} OMR/t</td></tr>
          <tr className="total"><td>Gas cost</td><td className="num">{price(g.costOmrPerUnit)} OMR</td><td className="num">{full(g.costOmrYear)} OMR</td></tr>
        </tbody>
      </table>
      <div className="tiny muted" style={{ marginTop: 6 }}>
        Gas in Oman is priced per MMBtu on the gross (higher heating value) basis. LHV = HHV ÷ {isLpg(g.supply) ? '1.08' : '1.11'}. Default LHVs are the IPCC 2006 values (natural gas 48.0, LPG 47.3 MJ/kg); enter your own from a gas analysis. Density 0.75 kg/Sm³ is a typical pipeline-gas value.
      </div>
    </>
  );
  if (inline)
    return (
      <div className="gas-inline">
        <div className="gas-inline-head">
          <b>Natural gas / LPG / LNG</b>
          <span className="small muted">{none ? `No gas in the base case – enter the amount if your process uses gas (boiler, dryer, furnace, feedstock).` : `${g.label} · ${full(g.costOmrYear)} OMR/yr`}</span>
        </div>
        {body}
      </div>
    );
  return (
    <Panel title="Natural gas – feedstock & fuel" sub={none ? `This process uses no gas in the base case. If yours does (steam boiler, dryer, furnace, reformer feed), enter the gas needed per ${i.unit}.` : `${g.label} · ${qty(g.mmbtuYear)} MMBtu/yr · ${full(g.costOmrYear)} OMR/yr`}>
      {body}
    </Panel>
  );
}
