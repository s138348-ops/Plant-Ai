// Utilities and land rents per zone, checked 6 Dec 2026 against Nama, APSR, Madayn, SEZAD and market references.
import { describe, expect, test } from 'vitest';
import { DB_VERSION, val } from '../src/data/db';
import { newSpec } from '../src/engine/builder';
import { analyse } from '../src/engine/engineering';

const at = (templateId: string, locationId: string) => analyse(newSpec({ idea: templateId, templateId, name: templateId, capacity: null, budget: null, locationId, dbVersion: DB_VERSION }), 10).result.inputs;

describe('utility tariffs', () => {
  test('non-residential electricity 25 bz/kWh and water OMR 1.320/m³ (Nama)', () => {
    expect(val('elec.nonres')).toBe(0.025);
    expect(val('water.nonres')).toBe(1.32);
    expect(at('date_processing', 'nizwa').electricityPrice).toBe(0.025);
    expect(at('date_processing', 'salalah_fz').waterPrice).toBe(1.32);
  });
});

describe('land rent by zone (OMR/m²/yr)', () => {
  test.each([
    ['date_processing', 'sohar_ic', 1],
    ['date_processing', 'rusayl', 1],
    ['pp_plant', 'duqm', 0.5],
    ['date_processing', 'duqm', 1],
    ['date_processing', 'sohar_fz', 2.5],
    ['date_processing', 'salalah_fz', 1.25],
    ['date_processing', 'khazaen', 2],
    ['date_processing', 'mazunah', 1.5],
  ])('%s at %s → %s', (tpl, loc, rent) => {
    expect(at(tpl, loc).landRentPerM2).toBe(rent);
  });
});
