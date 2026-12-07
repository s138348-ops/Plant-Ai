import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/data/templates';
import { newSpec } from '../src/engine/builder';
import { analyse, compareLocations, materialBalance } from '../src/engine/engineering';

describe('all archetypes run end-to-end', () => {
  for (const t of TEMPLATES) {
    it(t.id, () => {
      const spec = newSpec({ idea: t.name, templateId: t.id });
      const a = analyse(spec, 200);
      const k = a.result.kpis;
      expect(Number.isFinite(k.npv)).toBe(true);
      expect(k.tci).toBeGreaterThan(0);
      const mb = materialBalance(a.result.inputs, t);
      // eslint-disable-next-line no-console
      console.log(`${t.id.padEnd(16)} loc=${a.built.location.id.padEnd(10)} cap=${a.result.inputs.capacity.toFixed(0).padStart(9)} TCI=${(k.tci/1e6).toFixed(2).padStart(8)}M rev=${(k.revenue/1e6).toFixed(2).padStart(7)}M NPV=${(k.npv/1e6).toFixed(2).padStart(8)}M IRR=${k.irr===null?'  n/a':(k.irr*100).toFixed(1).padStart(5)}% PB=${k.paybackSimple?.toFixed(1) ?? 'n/a'} MSP=${k.msp?.toFixed(3)} price=${a.result.inputs.price} unitCost=${k.unitCost.toFixed(3)} BE=${k.breakEvenUtilisation?.toFixed(2)} P(+)=${a.mc.probPositive.toFixed(2)} -> ${a.decision.cls} closure=${mb.closure?.toFixed(3)}`);
    });
  }
  it('location comparison runs', () => {
    const rows = compareLocations(newSpec({ idea: 'pipes', templateId: 'hdpe_pipe' }));
    expect(rows.length).toBeGreaterThan(5);
    console.log(rows.map((r) => `${r.rank}. ${r.loc.id} score=${r.weighted.toFixed(1)} npv=${(r.result.kpis.npv/1e6).toFixed(2)}`).join('\n'));
  });
});
