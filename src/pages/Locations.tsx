import { useMemo, useState } from 'react';
import { compareLocations, LOCATION_CRITERIA } from '../engine/engineering';
import { omr, pct } from '../lib/format';
import { useProject } from '../state';
import { Bar, Calc, Note, PageHead, Panel } from '../ui/components';
import { OmanMap } from '../ui/OmanMap';

export default function Locations() {
  const { spec, analysis, update } = useProject();
  const [weights, setWeights] = useState<Record<string, number>>(() => Object.fromEntries(LOCATION_CRITERIA.map((c) => [c.key, c.weight])));
  const rows = useMemo(() => compareLocations(spec, weights), [spec, weights]);
  const [focus, setFocus] = useState<string>(analysis.built.location.id);
  const f = rows.find((r) => r.loc.id === focus) ?? rows[0];
  const wsum = Object.values(weights).reduce((a, b) => a + b, 0);
  const current = analysis.built.location.id;

  return (
    <div className="page">
      <PageHead title="Location comparison" desc="The full financial model is re-run at every suitable location (land rent, tariffs, gas availability, tax holiday, customs, VAT and logistics change per site), then combined with qualitative criteria in a weighted matrix. Adjust the weights to reflect your priorities." />
      <div className="grid g2">
        <Panel title="Map" sub="Circle size = weighted score; number = rank. Click a site for details.">
          <OmanMap points={rows.map((r) => ({ loc: r.loc, score: r.weighted, rank: r.rank, tone: r.result.kpis.npv >= 0 ? 'good' : 'bad' }))} selected={focus} onSelect={setFocus} />
          <div className="legend">
            <span><i style={{ background: 'var(--chart-3)' }} /> NPV ≥ 0</span>
            <span><i style={{ background: 'var(--chart-5)' }} /> NPV &lt; 0</span>
          </div>
        </Panel>
        <Panel title="Criteria weights" sub={`Sum ${(wsum * 100).toFixed(0)}% (normalised automatically)`}>
          <div className="stack">
            {LOCATION_CRITERIA.map((c) => (
              <div key={c.key} className="field">
                <label title={c.basis}>
                  {c.label}: <b>{((weights[c.key] / (wsum || 1)) * 100).toFixed(0)}%</b>
                </label>
                <input type="range" min={0} max={0.6} step={0.05} value={weights[c.key]} onChange={(e) => setWeights((w) => ({ ...w, [c.key]: Number(e.target.value) }))} />
                <span className="hint">{c.basis}</span>
              </div>
            ))}
            <button className="btn sm ghost" onClick={() => setWeights(Object.fromEntries(LOCATION_CRITERIA.map((c) => [c.key, c.weight])))}>Reset weights</button>
          </div>
        </Panel>
      </div>
      <Panel title="Ranking" flush>
        <div className="table-wrap">
          <table className="t compact">
            <thead>
              <tr>
                <th>#</th>
                <th>Location</th>
                <th className="num">Score</th>
                <th className="num">NPV (OMR)</th>
                <th className="num">IRR</th>
                <th className="num">Tax holiday</th>
                <th>Customs / VAT</th>
                <th className="num">Land OMR/m²/yr</th>
                <th>Gas</th>
                <th className="num">Port km</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.loc.id} onClick={() => setFocus(r.loc.id)} style={{ cursor: 'pointer', fontWeight: r.loc.id === current ? 600 : undefined }}>
                  <td>{r.rank}</td>
                  <td>
                    {r.loc.name} {r.loc.id === current && <span className="pill info">current</span>}
                  </td>
                  <td className="num">
                    <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      <Bar value={r.weighted} max={100} /> {r.weighted.toFixed(0)}
                    </div>
                  </td>
                  <td className={`num ${r.result.kpis.npv < 0 ? 'neg' : ''}`}>{omr(r.result.kpis.npv)}</td>
                  <td className="num">{pct(r.result.kpis.irr)}</td>
                  <td className="num">{r.result.inputs.taxHolidayYears} yr</td>
                  <td className="small">
                    {r.result.inputs.customsExempt ? 'exempt' : '5%'} / {r.result.inputs.vatMode === 'zoneZeroRated' ? 'zero-rated' : 'standard'}
                  </td>
                  <td className="num">{r.result.inputs.landRentPerM2}</td>
                  <td>{r.loc.gas ? '✓' : '—'}</td>
                  <td className="num">{r.loc.portKm}</td>
                  <td>
                    {r.loc.id !== current && (
                      <button className="btn sm" onClick={(e) => { e.stopPropagation(); update((s) => ({ ...s, locationId: r.loc.id })); }}>
                        Select
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      {f && (
        <Panel title={f.loc.name} sub={`${f.loc.zoneType} · ${f.loc.authority} · ${f.loc.governorate}`}>
          <div className="grid g3">
            <div>
              <h4>Advantages</h4>
              <ul className="small">{f.loc.advantages.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
            <div>
              <h4>Constraints</h4>
              <ul className="small">{f.loc.constraints.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
            <div>
              <h4>Criterion scores (0–100)</h4>
              <table className="t compact">
                <tbody>
                  {LOCATION_CRITERIA.map((c) => (
                    <tr key={c.key}>
                      <td className="small">{c.label}</td>
                      <td className="num">{f.scores[c.key].toFixed(0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="small" style={{ marginTop: 6 }}>Omanisation: {f.loc.omanisation}</div>
              {f.loc.gasNote && <div className="small">Gas: {f.loc.gasNote}</div>}
            </div>
          </div>
        </Panel>
      )}
      <Calc title="Method">
        <p>Score = Σ wᵢ·sᵢ / Σ wᵢ. Economics sᵢ = (NPV − NPV_min)/(NPV_max − NPV_min)×100 across the sites compared; logistics = (1 − d/d_max)×100 with d the road distance to the export port or to Muscat; incentives = 50 (tax holiday) + 25 (customs exemption) + 25 (VAT zero-rating); qualitative criteria map analyst scores 1–5 to 0–100. Sites without gas lose 40 points on infrastructure when the process needs gas.</p>
        <Note tone="warn">Qualitative scores (labour, infrastructure, supporting industry, expansion) are analyst judgements recorded in the database and should be confirmed with the zone authorities.</Note>
      </Calc>
    </div>
  );
}
