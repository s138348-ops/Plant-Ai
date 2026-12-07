import { describe, expect, it } from 'vitest';
import { findTemplate, TEMPLATES } from '../src/data/templates';
import { newSpec } from '../src/engine/builder';
import { analyse } from '../src/engine/engineering';
import { langCheck, plainReading, totalProductCost, turtonOperators } from '../src/engine/insight';
import { searchDatabase } from '../src/ai/agents';

describe('engineering-economics cross-checks', () => {
  it('Turton operator correlation: N_OL = sqrt(6.29 + 31.7 P² + 0.23 Nnp)', () => {
    const t = findTemplate('green_ammonia')!;
    const e = turtonOperators(t);
    // electrolyser, column (ASU), compressor, reactor, hx = 5 non-particulate steps, no solids
    expect(e.P).toBe(0);
    expect(e.Nnp).toBe(5);
    expect(e.perShift).toBeCloseTo(Math.sqrt(6.29 + 0.23 * 5), 10);
    expect(e.total).toBe(Math.ceil(Math.sqrt(6.29 + 0.23 * 5) * 4.5));
  });

  it('total product cost sheet reconciles with the engine for every archetype', () => {
    for (const t of TEMPLATES) {
      const a = analyse(newSpec({ idea: t.name, templateId: t.id, locationId: t.preferredLocations[0] ?? null }), 50);
      const r = a.result;
      const tpc = totalProductCost(r);
      const op = r.rows.filter((x) => x.phase === 'operation');
      const dep = op.slice(0, -1).reduce((s, x) => s + x.depreciation, 0) / Math.max(1, op.length - 1);
      const int = op.reduce((s, x) => s + x.interest, 0) / op.length;
      const expected = r.opex.variableAnnual + r.opex.fixedAnnual + dep + int - r.opex.byProductCredit;
      expect(Math.abs(tpc.tpc - expected) / Math.max(1, Math.abs(expected)), t.id).toBeLessThan(1e-9);
      expect(plainReading(a).length).toBe(6);
    }
  });

  it('Lang check applies only to factorial estimates', () => {
    const hd = findTemplate('hdpe_pipe')!;
    const a = analyse(newSpec({ idea: 'x', templateId: hd.id, locationId: 'sohar_fz' }), 50);
    const lc = langCheck(hd, a.result);
    if (['solid', 'solidFluid', 'fluid'].includes(hd.factorPreset)) expect(lc.applicable).toBe(true);
    const am = findTemplate('green_ammonia')!;
    expect(langCheck(am, analyse(newSpec({ idea: 'x', templateId: am.id, locationId: 'duqm' }), 50).result).applicable).toBe(false);
  });

  it('database search finds cited Omani facts', () => {
    const r = searchDatabase('minimum wage');
    expect(r.datapoints[0].id).toBe('labour.minwage_omani');
    expect(r.datapoints[0].sources.length).toBeGreaterThan(0);
    expect(searchDatabase('electricity tariff').datapoints.some((d) => d.id.startsWith('elec.'))).toBe(true);
  });

  it('customer workforce replaces the archetype staffing and Omani salaries escalate', () => {
    const base = newSpec({ idea: 'x', templateId: 'cafe', locationId: 'muscat' });
    const s = { ...base, labourEdit: [{ role: 'Barista', count: 3, monthlySalary: 400, omani: true }] };
    const a = analyse(s, 50);
    expect(a.result.inputs.labour).toHaveLength(1);
    expect(a.result.opex.labourAnnual).toBeCloseTo(3 * 400 * 12 * (1 + a.result.inputs.socialOmani), 6);
    const low = analyse({ ...s, labourEdit: [{ role: 'Barista', count: 3, monthlySalary: 300, omani: true }] }, 50);
    expect(low.built.notes.some((n) => n.includes('below the Omani minimum wage'))).toBe(true);
  });
});
