import { describe, expect, test } from 'vitest';
import { searchDatabase } from '../src/ai/agents';
import { allDatapoints, source } from '../src/data/db';

describe('investor information in the cited database', () => {
  test('every investor datapoint cites a source that exists', () => {
    const inv = allDatapoints().filter((d) => ['permits', 'investment'].includes(d.category) || d.id.startsWith('tax.pit') || d.id.startsWith('ss.'));
    expect(inv.length).toBeGreaterThan(10);
    for (const d of inv) for (const s of d.sources) expect(source(s), `${d.id} -> ${s}`).toBeTruthy();
  });
  test.each([
    ['What salaries do workers earn in Oman?', 'labour.'],
    ['What do expat work permits cost?', 'permit.cat1'],
    ['personal income tax', 'tax.pit_rate'],
    ['can a foreigner own 100% of a company', 'invest.foreign_ownership'],
    ['How much is land rent in Duqm?', 'land.duqm'],
  ])('offline search answers "%s"', (q, id) => {
    expect(searchDatabase(q, 6).datapoints.some((d) => d.id.startsWith(id))).toBe(true);
  });
});
