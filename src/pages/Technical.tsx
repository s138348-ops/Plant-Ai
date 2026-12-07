import { useState } from 'react';
import { materialBalance, utilities } from '../engine/engineering';
import { full, omr, pct, qty } from '../lib/format';
import { useProject } from '../state';
import { Calc, Eq, Kpi, Note, PageHead, Panel, Tabs } from '../ui/components';
import SimulationLink from './SimulationLink';
import GasPanel from '../ui/GasPanel';

export default function Technical() {
  const { analysis } = useProject();
  const tpl = analysis.built.template;
  const i = analysis.result.inputs;
  const [tab, setTab] = useState<'tech' | 'mb' | 'energy' | 'equip' | 'hse'>('tech');
  const mb = materialBalance(i, tpl);
  const u = utilities(i);
  const prod = i.capacity * i.utilisation * i.salesFraction;
  return (
    <div className="page">
      <PageHead title="Technical & engineering" desc={`Conceptual (screening-level) engineering for ${tpl.name}. Balances are on a per-unit basis scaled to steady-state production of ${qty(prod)} ${i.unit}/yr. Not a substitute for detailed design.`} />
      <div className="kpis">
        <Kpi label="Design capacity" value={qty(i.capacity)} sub={`${i.unit}/yr`} prov={analysis.built.prov.capacity} />
        <Kpi label="Operating hours" value={full(i.operatingHours)} sub="h/yr" />
        <Kpi label="Electricity" value={qty(u.electricityMWh)} sub={`MWh/yr · ${qty(u.averageLoadKW)} kW avg`} />
        <Kpi label="Water" value={qty(u.waterM3)} sub="m³/yr" />
        <Kpi label="Gas / heat" value={qty(u.gasMMBtu)} sub={`MMBtu/yr · ${u.gasHeatMW.toFixed(2)} MW`} />
        <Kpi label="CO₂ emissions" value={qty(u.co2Total)} sub={`t/yr · ${u.co2PerUnit.toFixed(3)} t/${i.unit}`} />
      </div>
      <Panel flush>
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { v: 'tech', label: 'Technology selection' },
            { v: 'mb', label: 'Material balance' },
            { v: 'energy', label: 'Energy & utilities' },
            { v: 'equip', label: 'Major equipment' },
            { v: 'hse', label: 'Environment & safety' },
          ]}
        />
        <div className="panel-body">
          {tab === 'tech' && (
            <div className="stack">
              <div className="table-wrap">
                <table className="t">
                  <thead>
                    <tr>
                      <th>Technology</th>
                      <th className="num">TRL</th>
                      <th>Advantages</th>
                      <th>Disadvantages</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {tpl.technologies.map((x) => (
                      <tr key={x.name}>
                        <td>
                          <b>{x.name}</b>
                        </td>
                        <td className="num">{x.trl}</td>
                        <td className="small">{x.pros}</td>
                        <td className="small">{x.cons}</td>
                        <td>{x.selected && <span className="pill good">selected basis</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Note>The selected technology defines the cost and consumption basis of the archetype. TRL = technology readiness level (1–9). Alternative technologies would need their own cost estimate.</Note>
              <div className="small">
                <b>Integration opportunities:</b> {tpl.integration.join('; ') || '—'}
              </div>
            </div>
          )}
          {tab === 'mb' && (
            <div className="stack">
              <div className="table-wrap">
                <table className="t compact">
                  <thead>
                    <tr>
                      <th>Stream</th>
                      <th>In/Out</th>
                      <th className="num">Per {i.unit}</th>
                      <th>Unit</th>
                      <th className="num">Per hour</th>
                      <th className="num">Per year</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mb.rows.map((r, k) => (
                      <tr key={k}>
                        <td>{r.stream}</td>
                        <td>{r.direction === 'in' ? 'In' : 'Out'}</td>
                        <td className="num">{r.perUnit.toPrecision(4)}</td>
                        <td>{r.unit}</td>
                        <td className="num">{qty(r.perHour)}</td>
                        <td className="num">{qty(r.perYear)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {mb.massBasis && mb.closure !== null && <Note tone={Math.abs(mb.closure - 1) < 0.02 ? 'good' : 'warn'}>Mass balance: losses, moisture and rejects are computed by difference, so closure ({pct(mb.closure)}) holds by construction and is not an independent check. Compare the loss line with the typical yield of the process instead.</Note>}
              <div className="small">{tpl.materialBalanceNote}</div>
              <Calc title="Basis">
                <Eq>{`Steady-state production P = capacity × utilisation × saleable share = ${qty(i.capacity)} × ${i.utilisation} × ${i.salesFraction} = ${qty(prod)} ${i.unit}/yr\nStream flow (per yr) = specific consumption × P;  per hour = per yr / ${mb.hoursAtLoad} h`}</Eq>
              </Calc>
            </div>
          )}
          {tab === 'energy' && (
            <div className="stack">
              <GasPanel />
              <table className="t compact">
                <thead>
                  <tr>
                    <th>Utility</th>
                    <th className="num">Specific</th>
                    <th className="num">Annual</th>
                    <th className="num">Price</th>
                    <th className="num">Cost OMR/yr</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Electricity</td>
                    <td className="num">{i.electricityKwhPerUnit} kWh/{i.unit}</td>
                    <td className="num">{qty(u.electricityMWh)} MWh</td>
                    <td className="num">{(i.electricityPrice * 1000).toFixed(1)} bz/kWh</td>
                    <td className="num">{omr(u.electricityMWh * 1000 * i.electricityPrice)}</td>
                  </tr>
                  <tr>
                    <td>Water</td>
                    <td className="num">{i.waterM3PerUnit} m³/{i.unit}</td>
                    <td className="num">{qty(u.waterM3)} m³</td>
                    <td className="num">{i.waterPrice.toFixed(3)} OMR/m³</td>
                    <td className="num">{omr(u.waterM3 * i.waterPrice)}</td>
                  </tr>
                  <tr>
                    <td>{i.gasSupply === 'lpg' || i.gasSupply === 'lpg_export' ? 'LPG (propane)' : i.gasSupply === 'lng' ? 'Natural gas (LNG)' : i.gasSupply === 'diesel' ? 'Heat (diesel – no gas network)' : 'Natural gas (pipeline)'}</td>
                    <td className="num">{i.gasMMBtuPerUnit} MMBtu/{i.unit}</td>
                    <td className="num">{qty(u.gasMMBtu)} MMBtu</td>
                    <td className="num">{i.gasPriceUsd.toFixed(2)} USD/MMBtu</td>
                    <td className="num">{omr(u.gasMMBtu * i.gasPriceUsd * 0.3845)}</td>
                  </tr>
                  <tr>
                    <td>Diesel</td>
                    <td className="num">{i.fuelLPerUnit} L/{i.unit}</td>
                    <td className="num">{qty(u.fuelL)} L</td>
                    <td className="num">{i.fuelPrice.toFixed(3)} OMR/L</td>
                    <td className="num">{omr(u.fuelL * i.fuelPrice)}</td>
                  </tr>
                </tbody>
              </table>
              <table className="t compact">
                <thead>
                  <tr>
                    <th>Emissions</th>
                    <th className="num">t CO₂/yr</th>
                    <th>Basis</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Scope 1 (fuel combustion)</td>
                    <td className="num">{qty(u.co2Scope1)}</td>
                    <td className="small">Gas 0.0531 t/MMBtu; diesel 2.68 kg/L (IPCC default factors)</td>
                  </tr>
                  <tr>
                    <td>Scope 2 (grid electricity)</td>
                    <td className="num">{qty(u.co2Scope2)}</td>
                    <td className="small">Grid factor 0.45 t/MWh (estimate for gas-fired Omani grid)</td>
                  </tr>
                  <tr className="total">
                    <td>Total</td>
                    <td className="num">{qty(u.co2Total)}</td>
                    <td />
                  </tr>
                </tbody>
              </table>
              <div className="small">{tpl.energyNote}</div>
            </div>
          )}
          {tab === 'equip' && (
            <div className="stack">
              <ol className="small" style={{ margin: 0, paddingInlineStart: 20 }}>
                {tpl.equipmentList.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ol>
              <Note>
                Delivered equipment cost E = OMR {full(i.equipmentCost)} (scaled from the archetype reference with exponent {tpl.scaleExponent}). {tpl.costBasisNote}
              </Note>
            </div>
          )}
          {tab === 'hse' && (
            <div className="grid g2">
              <div>
                <h4>Safety considerations</h4>
                <ul className="small">
                  {tpl.safety.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <h4>Hazard classification</h4>
                <p className="small">{tpl.hazardous ? 'Hazardous materials or processes present – HAZID/HAZOP, QRA and Civil Defence approvals required.' : 'No major-hazard materials in the base design; standard occupational safety applies.'}</p>
              </div>
              <div>
                <h4>Wastes</h4>
                <ul className="small">
                  {tpl.wastes.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <h4>Environmental considerations</h4>
                <ul className="small">
                  {tpl.environment.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <p className="small muted">Environmental permit from the Environment Authority (EA) is required before construction; an EIA is required for most industrial projects.</p>
              </div>
            </div>
          )}
        </div>
      </Panel>
      <SimulationLink />
    </div>
  );
}
