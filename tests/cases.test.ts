// The 7 course test cases, run exactly as the Home page does offline (keyword classifier →
// spec → location matrix when no location is given). Locks in the feasibility class so a
// data or engine change that flips a verdict is noticed. Writes a table to CASES_OUT if set.
import { writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { classifyOffline } from '../src/ai/agents';
import { DB_VERSION } from '../src/data/db';
import { findTemplate } from '../src/data/templates';
import { newSpec } from '../src/engine/builder';
import { analyse, compareLocations } from '../src/engine/engineering';
import { EXAMPLES } from '../src/pages/Home';

const EXPECTED: Record<string, string> = {
  'Green ammonia (Duqm)': 'Currently not feasible',
  'Polymer: HDPE pipes': 'Conditionally feasible',
  'Solar PV plant': 'Conditionally feasible',
  'Water treatment (SWRO)': 'Currently not feasible',
  'Greenhouse farming': 'Currently not feasible',
  'Food: date processing': 'Conditionally feasible',
  'Small café': 'Conditionally feasible',
};

test('7 course cases reproduce their documented verdicts', () => {
  const rows: string[] = [];
  for (const ex of EXAMPLES) {
    const cls = classifyOffline(ex.idea);
    const tpl = findTemplate(cls.templateId)!;
    let s = newSpec({ idea: ex.idea, templateId: tpl.id, name: ex.label, capacity: ex.capacity ?? null, budget: ex.budget ?? null, locationId: ex.location ?? null, dbVersion: DB_VERSION });
    if (!s.locationId) s = { ...s, locationId: compareLocations(s)[0].loc.id };
    const a = analyse(s, 300);
    const k = a.result.kpis;
    rows.push([ex.label, tpl.id, s.locationId, a.decision.cls, Math.round(k.tci), Math.round(k.npv), k.irr === null ? 'n/a' : (k.irr * 100).toFixed(1) + '%', k.paybackSimple?.toFixed(1) ?? 'n/a', k.msp?.toPrecision(4) ?? 'n/a', (a.mc.probPositive * 100).toFixed(0) + '%'].join(' | '));
    expect(a.decision.cls, ex.label).toBe(EXPECTED[ex.label]);
  }
  if (process.env.CASES_OUT) writeFileSync(process.env.CASES_OUT, rows.map((r) => `| ${r} |`).join('\n') + '\n');
});

test('showcase: 400 kt/yr green ammonia in Duqm is feasible with its two cited customer choices', async () => {
  const { showcaseAmmonia } = await import('../src/data/showcase');
  const s = showcaseAmmonia();
  const a = analyse(s, 300);
  expect(s.capacity).toBe(400000);
  expect(s.locationId).toBe('duqm');
  expect(Object.keys(s.overrides).sort()).toEqual(['equipmentCost', 'price']);
  expect(a.result.kpis.npv).toBeGreaterThan(0);
  expect(['Feasible', 'Highly feasible']).toContain(a.decision.cls);
  // Without the two choices the same plant is not feasible – the assumptions carry the result.
  const plain = analyse({ ...s, overrides: {} }, 300);
  expect(plain.result.kpis.npv).toBeLessThan(0);
});
