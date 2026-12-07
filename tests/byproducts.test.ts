import { expect, test } from 'vitest';
import { DB_VERSION } from '../src/data/db';
import { newSpec } from '../src/engine/builder';
import { assessByProducts } from '../src/engine/byproducts';
import { analyse } from '../src/engine/engineering';
import { showcaseAmmonia } from '../src/data/showcase';

const inputs = (templateId: string) => analyse(newSpec({ idea: templateId, templateId, name: templateId, capacity: null, budget: null, locationId: null, dbVersion: DB_VERSION }), 10).result.inputs;

test('green ammonia oxygen is sellable only with a buyer, and is not counted in the base case', () => {
  const r = assessByProducts(inputs('green_ammonia')).rows[0];
  expect(r.verdict).toBe('buyer_needed');
  expect(r.npvAdded).toBe(0);
  expect(r.marketPrice).toBeGreaterThan(30); // 80 EUR/t ≈ OMR 33.8/t
  expect(r.marketPrice).toBeLessThan(40);
  expect(r.potentialRevenue!).toBeGreaterThan(0);
  expect(r.potentialNpv!).toBeGreaterThan(0);
});

test('a priced by-product is counted and adds to revenue and NPV', () => {
  const a = assessByProducts(inputs('date_processing'));
  expect(a.rows[0].verdict).toBe('counted');
  expect(a.totalRevenue).toBeGreaterThan(0);
  expect(a.totalNpvAdded).toBeGreaterThan(0);
});

test('the showcase result is unchanged by the by-product assessment', () => {
  const a = analyse(showcaseAmmonia(), 10);
  expect(a.decision.cls).toBe('Feasible');
  expect(assessByProducts(a.result.inputs).totalNpvAdded).toBe(0);
});
