import { describe, expect, it } from 'vitest';
import { analyse } from '../src/engine/engineering';
import { newSpec } from '../src/engine/builder';

describe('construction and loan repayment schedule inputs', () => {
  const base = newSpec({ idea: 'acid', templateId: 'sulphuric_acid', capacity: 495_000, budget: null, locationId: 'sohar_fz' });
  it('construction years, grace and repayment period drive the loan cash flows', () => {
    const s = { ...base, overrides: { constructionYears: { value: 3, by: 'user' as const, at: '' } }, financing: { debtFraction: 0.6, tenor: 8, grace: 2 } };
    const a = analyse(s, 0);
    const rows = a.result.rows;
    expect(rows.filter((r) => r.phase === 'construction')).toHaveLength(3);
    const repayYears = rows.map((r, k) => (r.principal > 0 ? k : -1)).filter((k) => k >= 0);
    expect(repayYears[0]).toBe(3 + 2); // repayment starts after 3 build years + 2 grace years
    expect(repayYears).toHaveLength(8);
    const drawn = rows.reduce((t, r) => t + r.loanDraw, 0);
    const repaid = rows.reduce((t, r) => t + r.principal, 0);
    expect(repaid).toBeCloseTo(drawn, 0);
  });
});
