import { describe, expect, it } from 'vitest';
import { VALIDATION_CASES, runValidationCase } from '../src/engine/validation';
import { source } from '../src/data/db';
import { analyse } from '../src/engine/engineering';
import { newSpec } from '../src/engine/builder';

// Locks the published-case comparison shown on the "Checked against real projects" page.
// If an engine or data change moves a case out of its status, this test makes the change visible.
const expected: Record<string, string[]> = {
  ibri2: ['match'],
  irena_pv: ['match', 'close'],
  hassyan: ['explained'],
  coromandel: ['explained'],
  maaden: ['close'],
  aci_wdg: ['match', 'close'],
  eiri_wdg: ['close'],
  ammonia_me: ['match'],
  barka5: ['close'],
  sohar_flour: ['close'],
  salalah_mills: ['explained'],
  pdo_uoc: ['match'],
  lng_oies: ['match'],
  asaffa_poultry: ['match'],
  nile_pet_egypt: ['match'],
  hongtong_duqm: ['explained'],
  mazoon_dairy: ['explained'],
  simak_fish: ['explained'],
  suwaiq_greenhouse: ['explained'],
  odpp_rumais_dates: ['explained'],
};

describe('validation against published cases', () => {
  it('every case cites sources that exist in the register', () => {
    for (const c of VALIDATION_CASES) for (const id of c.sources) expect(source(id), `${c.id}: ${id}`).toBeTruthy();
  });
  for (const c of VALIDATION_CASES) {
    it(`${c.id} keeps its status`, () => {
      const r = runValidationCase(c);
      expect(r.rows.map((x) => x.status)).toEqual(expected[c.id]);
      for (const x of r.rows) {
        expect(x.value).not.toBeNull();
        expect(x.value!).toBeGreaterThan(0);
        if (x.status !== 'match') expect(x.m.why, `${c.id} ${x.m.label} needs an explanation`).toBeTruthy();
      }
    });
  }
  it('mega sulphuric acid plants are costed as parallel trains', () => {
    const one = analyse(newSpec({ idea: 'acid', templateId: 'sulphuric_acid', capacity: 1_600_000, budget: null, locationId: 'sohar_fz' }), 0);
    const three = analyse(newSpec({ idea: 'acid', templateId: 'sulphuric_acid', capacity: 4_800_000, budget: null, locationId: 'sohar_fz' }), 0);
    const r = three.result.kpis.fci / one.result.kpis.fci;
    expect(r).toBeGreaterThan(2.6); // ≈ 3^0.95 = 2.84, not (3)^0.65 = 2.04
    expect(r).toBeLessThan(3);
    expect(three.built.prov.equipmentCost.note).toMatch(/3 parallel trains/);
  });
});

describe('validation cases as saved projects', () => {
  it('each case becomes a saved project with a stable id, its capacity and the published figures in its notes', async () => {
    const { validationProjects } = await import('../src/engine/validation');
    const ps = validationProjects();
    expect(ps).toHaveLength(VALIDATION_CASES.length);
    expect(new Set(ps.map((p) => p.id)).size).toBe(ps.length);
    ps.forEach((p, i) => {
      const c = VALIDATION_CASES[i];
      expect(p.id).toBe(`validation_${c.id}`);
      expect(p.capacity).toBe(c.capacity);
      expect(p.locationId).toBe(c.locationId);
      expect(p.notes).toMatch(/published/);
      expect(Number.isFinite(analyse(p, 0).result.kpis.npv)).toBe(true);
    });
  });
});

describe('customer equipment list', () => {
  it('replaces the scaled estimate of E, sets the imported share and changes TCI', async () => {
    const { suggestedEquipment, equipmentTotal } = await import('../src/engine/builder');
    const base = newSpec({ idea: 'acid', templateId: 'sulphuric_acid', capacity: 495_000, budget: null, locationId: 'sohar_fz' });
    const a0 = analyse(base, 0);
    const sug = suggestedEquipment(a0.built.template.equipmentList, a0.result.inputs.equipmentCost, a0.result.inputs.importedEquipmentShare);
    expect(Math.abs(equipmentTotal(sug) - a0.result.inputs.equipmentCost)).toBeLessThan(sug.length); // equal split keeps E
    const edited = sug.map((x, k) => (k === 0 ? { ...x, unitCost: x.unitCost + 1_000_000, imported: false, basis: 'Vendor quote' } : x));
    const a1 = analyse({ ...base, equipmentEdit: edited }, 0);
    expect(a1.result.inputs.equipmentCost).toBeCloseTo(equipmentTotal(edited), 0);
    expect(a1.result.inputs.importedEquipmentShare).toBeLessThan(1);
    expect(a1.result.kpis.tci).toBeGreaterThan(a0.result.kpis.tci + 1_000_000);
    expect(a1.built.prov.equipmentCost.cls).toBe('user');
  });
});
