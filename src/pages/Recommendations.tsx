import { useMemo } from 'react';
import { recommendations } from '../engine/engineering';
import { omr } from '../lib/format';
import { useProject } from '../state';
import { Empty, Note, PageHead, Panel } from '../ui/components';
import { DecisionCard } from './Dashboard';

export default function Recommendations() {
  const { spec, update, setOverride } = useProject();
  const recs = useMemo(() => recommendations(spec), [spec]);
  const apply = (r: (typeof recs)[number]) => {
    const a = r.apply;
    if (!a) return;
    if (a.kind === 'location') update((s) => ({ ...s, locationId: a.value }));
    else if (a.kind === 'capacity') update((s) => ({ ...s, capacity: a.value }));
    else if (a.kind === 'incentive') update((s) => ({ ...s, incentives: { ...s.incentives, [a.value]: true } }));
    else if (a.kind === 'financing') update((s) => ({ ...s, financing: { ...s.financing, debtFraction: a.value } }));
    else if (a.kind === 'override') setOverride(a.value.key, a.value.value, 'ai', { note: r.change, confidence: r.confidence });
  };
  return (
    <div className="page">
      <PageHead title="AI recommendations" desc="Optimisation options found by re-running the deterministic model with alternative locations, capacities, incentives, energy supply and financing. Each gain is a computed ΔNPV, not a guess. Apply one to update the project (you can undo it on the Home page)." />
      <DecisionCard />
      {recs.length === 0 ? <Empty>No improvement above the materiality threshold was found among the options tested.</Empty> : recs.map((r) => (
        <Panel key={r.title} title={r.title} sub={r.change} actions={
          <>
            {r.npvGain !== null && <span className={`pill ${r.npvGain > 0 ? 'good' : 'bad'}`}>ΔNPV {r.npvGain > 0 ? '+' : ''}{omr(r.npvGain)} OMR</span>}
            <span className="pill">{r.confidence} confidence</span>
            {r.apply && <button className="btn sm primary" onClick={() => apply(r)}>Apply</button>}
          </>
        }>
          <div className="grid g4 small">
            <div><b>Why</b><div>{r.why}</div></div>
            <div><b>Benefit</b><div>{r.benefit}</div></div>
            <div><b>Risks & trade-offs</b><div>{r.risks}</div></div>
            <div><b>Verify with</b><div>{r.verify}</div></div>
          </div>
        </Panel>
      ))}
      <Note>Options tested: every suitable Omani location; capacity ×0.5/×1.5/×2 within the archetype range; industrial customs exemption; on-site solar for 40% of electricity; gearing 40% or 60%; price needed to reach NPV = 0. Recommendations are ranked by ΔNPV.</Note>
    </div>
  );
}
