// Offline "define my own product" and the new sector templates.
import { describe, expect, test } from 'vitest';
import { DB_VERSION, val } from '../src/data/db';
import { TEMPLATES, buildUserTemplate, classifyByKeywords, findTemplate } from '../src/data/templates';
import { newSpec } from '../src/engine/builder';
import { analyse } from '../src/engine/engineering';

const run = (templateId: string, customTemplate?: any) => analyse(newSpec({ idea: templateId, templateId, customTemplate, name: templateId, capacity: null, budget: null, locationId: null, dbVersion: DB_VERSION }), 10);

describe('sector coverage', () => {
  test.each([
    ['LNG export plant in Sur', 'lng_plant'],
    ['crude oil field development in Al Wusta', 'oil_field'],
    ['dairy factory for fresh milk and laban', 'dairy_plant'],
    ['broiler chicken poultry farm in Ibri', 'poultry_plant'],
    ['wheat flour mill in Sohar', 'flour_mill'],
    ['polypropylene polymer plant', 'pp_plant'],
    ['green ammonia from hydrogen', 'green_ammonia'],
  ])('“%s” → %s', (idea, id) => {
    expect(classifyByKeywords(idea)[0]?.template.id).toBe(id);
  });
  test('petroleum income is taxed at 55% with no zone holiday', () => {
    const a = run('oil_field');
    expect(a.result.inputs.citRate).toBe(val('tax.cit_petroleum'));
    expect(a.result.inputs.taxHolidayYears).toBe(0);
  });
  test('oil field operating cost uses the PDO 2024 benchmark', () => {
    const t = findTemplate('oil_field')!;
    expect(t.rawMaterials[0].price).toBeCloseTo(val('oil.pdo_uoc_2024') * val('fx.usd_omr'), 3);
    expect(t.price).toBeCloseTo(val('commodity.dubai') * val('fx.usd_omr'), 2);
  });
  test('LNG feed gas includes ~10% liquefaction fuel on 52 MMBtu/t', () => {
    expect(findTemplate('lng_plant')!.gasMMBtuPerUnit).toBeCloseTo(52 / 0.9, 0);
  });
  test('flour mill wheat price follows the World Bank benchmark + freight', () => {
    expect(findTemplate('flour_mill')!.rawMaterials[0].price).toBeCloseTo(val('commodity.wheat') * val('fx.usd_omr') + 15, 1);
  });
  test('every template produces finite KPIs', () => {
    for (const t of TEMPLATES) {
      const k = run(t.id).result.kpis;
      expect(Number.isFinite(k.npv), t.id).toBe(true);
      expect(k.tci, t.id).toBeGreaterThan(0);
    }
  });
});

describe('define my own product (offline)', () => {
  const base = findTemplate('date_processing')!;
  const tpl = buildUserTemplate(base, { name: 'Frankincense essential oil', unit: 'kg', price: 120, capacity: 2000, equipmentCost: 150000, materialCost: 40, kwhPerUnit: 8, market: 'export' });
  const a = run(tpl.id, tpl);
  const i = a.result.inputs;
  test('uses the user figures', () => {
    expect(i.price).toBe(120);
    expect(i.capacity).toBe(2000);
    expect(i.unit).toBe('kg');
    expect(i.equipmentCost).toBeCloseTo(150000, 0);
    expect(i.rawMaterials).toHaveLength(1);
    expect(i.rawMaterials[0].price).toBe(40);
  });
  test('labels them as customer values', () => {
    expect(a.built.prov.price.cls).toBe('user');
    expect(a.built.prov.equipmentCost.cls).toBe('user');
    expect(i.rawMaterials[0].prov?.cls).toBe('user');
  });
  test('base-unit utilities are not carried into the new unit', () => {
    expect(i.gasMMBtuPerUnit + i.fuelLPerUnit + i.packagingPerUnit).toBe(0);
    expect(i.byProducts ?? []).toHaveLength(0);
  });
});
