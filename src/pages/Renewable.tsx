import { useState } from 'react';
import { val } from '../data/db';
import { renewableOptions, utilities } from '../engine/engineering';
import { omr, pct, qty } from '../lib/format';
import { useProject } from '../state';
import { HBarChart } from '../ui/charts';
import { Calc, Eq, Kpi, Note, PageHead, Panel, ProvBadge } from '../ui/components';

export default function Renewable() {
  const { analysis, setOverride } = useProject();
  const i = analysis.result.inputs;
  const loc = analysis.built.location;
  const u = utilities(i);
  const [disc, setDisc] = useState(Math.round(analysis.result.kpis.discountRate * 1000) / 10);
  const isPv = analysis.built.template.kind === 'energy';
  const annual = Math.max(u.electricityMWh, 1);
  const ro = renewableOptions(annual, loc, disc / 100, i.electricityPrice);
  const best = [...ro.options].sort((a, b) => a.lcoe - b.lcoe)[0];

  return (
    <div className="page">
      <PageHead title="Renewable energy" desc={isPv ? 'This project is itself a solar generator. The screening below compares supply options for an equivalent electricity demand.' : `Screening of renewable supply options for the plant’s electricity demand of ${qty(annual)} MWh/yr at ${loc.name}.`} />
      <div className="kpis">
        <Kpi label="Electricity demand" value={`${qty(annual)} MWh`} sub={`${qty(u.averageLoadKW)} kW average load`} />
        <Kpi label="PV specific yield" value={`${loc.pvYield}`} sub={`kWh/kWp/yr – ${loc.pvYieldMethod}`} />
        <Kpi label="Mean wind speed" value={`${loc.windMs} m/s`} sub={loc.windNote ?? 'screening value'} />
        <Kpi label="Grid tariff" value={`${(i.electricityPrice * 1000).toFixed(1)} bz/kWh`} prov={analysis.built.prov.electricityPrice} />
        <Kpi label="Lowest-cost option" value={best.label.split(' (')[0].split(':')[0]} sub={`LCOE ${(best.lcoe * 1000).toFixed(1)} bz/kWh`} tone="good" />
        <Kpi label="Grid CO₂ (Scope 2)" value={`${qty(u.co2Scope2)} t/yr`} sub={`${val('grid.emission_factor')} t/MWh`} />
      </div>
      <Panel title="Supply options" actions={<label className="small row">Discount rate <input type="number" value={disc} step={0.5} style={{ width: 70 }} onChange={(e) => setDisc(Number(e.target.value) || 0)} /> %</label>} flush>
        <div className="table-wrap">
          <table className="t compact">
            <thead>
              <tr>
                <th>Option</th>
                <th className="num">Capacity</th>
                <th className="num">CAPEX (OMR)</th>
                <th className="num">O&M (OMR/yr)</th>
                <th className="num">LCOE (bz/kWh)</th>
                <th className="num">Renewable share</th>
                <th className="num">Land (ha)</th>
                <th className="num">CO₂ avoided (t/yr)</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ro.options.map((o) => (
                <tr key={o.key}>
                  <td>
                    {o.label}
                    <div className="tiny muted">{o.notes}</div>
                  </td>
                  <td className="num">{o.capacityKW ? `${qty(o.capacityKW / 1000)} MW` : '—'}</td>
                  <td className="num">{omr(o.capex)}</td>
                  <td className="num">{omr(o.annualOm)}</td>
                  <td className="num">{(o.lcoe * 1000).toFixed(1)}</td>
                  <td className="num">{pct(o.coverage, 0)}</td>
                  <td className="num">{o.landHa.toFixed(1)}</td>
                  <td className="num">{qty(o.co2Avoided)}</td>
                  <td>
                    {o.key !== 'grid' && !isPv && (
                      <button className="btn sm" title="Use this LCOE as the project electricity price (captive supply; capex then sits with a third-party PPA provider)" onClick={() => setOverride('electricityPrice', o.lcoe, 'user', { note: `Captive/PPA supply: ${o.label} at LCOE ${(o.lcoe * 1000).toFixed(1)} bz/kWh (screening).` })}>
                        Use as PPA price
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid g2">
        <Panel title="Levelised cost of electricity" sub="bz/kWh (1 baisa = 0.001 OMR)">
          <HBarChart data={ro.options.map((o) => ({ label: o.label.split(' (')[0].slice(0, 30), value: o.lcoe * 1000 }))} unit="bz/kWh" />
        </Panel>
        <Panel title="Method & data">
          <Eq>{`CRF = r(1+r)^n / ((1+r)^n − 1) = ${ro.crfUsed.toFixed(4)}  (r = ${disc}%, n = 25 yr)\nLCOE = (CAPEX × CRF + O&M) / annual energy\nPV size (kWp) = demand (kWh) / specific yield (kWh/kWp)`}</Eq>
          <ul className="small clean">
            <li>PV CAPEX USD {val('pv.capex')}/kW <ProvBadge prov={{ cls: 'reference', sources: ['irena_rpgc2024'], confidence: 'medium', note: 'IRENA Renewable Power Generation Costs in 2024: global weighted average utility-scale PV.' }} /></li>
            <li>Wind CAPEX USD {val('wind.capex')}/kW · BESS USD {val('bess.capex')}/kWh (screening references)</li>
            <li>Yield: {loc.pvYieldMethod}</li>
          </ul>
          <Note tone="warn">Screening only: no hourly dispatch simulation. Grid export and net-billing require APSR approval; captive plants above set sizes need a generation licence.</Note>
        </Panel>
      </div>
      <Calc title="Hybrid option assumptions">
        <p className="small">PV sized at 70% of annual energy, battery storing 20% of daily energy, 92% delivered-energy factor; residual demand from the grid at the tariff. Wind capacity factor from the screening relation CF ≈ 0.087·v − 0.18 (bounded 18–42%).</p>
      </Calc>
    </div>
  );
}
