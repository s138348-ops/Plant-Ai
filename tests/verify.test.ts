// Independent re-check of the model's arithmetic and of the Omani rules it applies.
import { describe, expect, test } from 'vitest';
import { DB_VERSION, val } from '../src/data/db';
import { showcaseAmmonia } from '../src/data/showcase';
import { TEMPLATES } from '../src/data/templates';
import { newSpec } from '../src/engine/builder';
import { analyse } from '../src/engine/engineering';
import { staffCost } from '../src/engine/model';

const cases = [
  ['showcase', analyse(showcaseAmmonia(), 10)],
  ...TEMPLATES.map((t) => [t.id, analyse(newSpec({ idea: t.id, templateId: t.id, name: t.id, capacity: null, budget: null, locationId: null, dbVersion: DB_VERSION }), 10)] as const),
] as const;

describe.each(cases)('%s', (_name, a) => {
  const r = a.result;
  const i = r.inputs;
  const k = r.kpis;
  test('Omani statutory rates are the cited ones', () => {
    // 15% standard; 3% for small Omani companies meeting all PwC/Income Tax Law conditions.
    expect([val('tax.cit_standard'), val('tax.cit_sme'), val('tax.cit_petroleum')]).toContain(i.citRate);
    if (a.built.template.taxRegime === 'petroleum') expect(i.citRate).toBe(0.55);
    expect(i.vatRate).toBe(0.05);
    expect(i.customsRate).toBe(0.05);
    expect(i.socialOmani).toBe(val('ss.employer_omani'));
    expect(i.socialExpat).toBe(0.03);
  });
  test('NPV equals the discounted free cash flows', () => {
    const own = r.rows.reduce((s, x, t) => s + x.fcffUnlevered / (1 + k.discountRate) ** t, 0);
    expect(Math.abs(own - k.npv)).toBeLessThan(Math.max(1, Math.abs(k.npv) * 1e-9));
  });
  test('IRR sets NPV to zero', () => {
    if (k.irr === null) return;
    const at = r.rows.reduce((s, x, t) => s + x.fcffUnlevered / (1 + k.irr!) ** t, 0);
    const scale = r.rows.reduce((s, x) => s + Math.abs(x.fcffUnlevered), 0);
    expect(Math.abs(at) / scale).toBeLessThan(1e-6);
  });
  test('WACC = debt share × after-tax loan rate + equity share × CAPM cost of equity', () => {
    const ke = val('macro.policy_rate') + val('macro.beta') * val('macro.erp_oman') + val('macro.size_premium');
    expect(i.costOfEquity).toBeCloseTo(ke, 10);
    const w = i.debtFraction * i.interestRate * (1 - i.citRate) + (1 - i.debtFraction) * ke;
    expect(k.wacc).toBeCloseTo(w, 10);
  });
  test('tax equals the CIT rate × taxable income, and zero during the holiday', () => {
    const op = r.rows.filter((x) => x.phase === 'operation');
    op.forEach((x, n) => {
      expect(x.tax).toBeCloseTo(x.taxableIncome * i.citRate, 6);
      if (n < i.taxHolidayYears) expect(x.tax).toBe(0);
    });
  });
  test('cumulative cash flow and payback agree', () => {
    if (k.paybackSimple === null) return;
    const C = i.constructionYears;
    const yr = Math.ceil(k.paybackSimple) + C - 1;
    expect(r.rows[Math.min(yr, r.rows.length - 1)].cumulativeFcff).toBeGreaterThanOrEqual(-1e-6);
  });
  test('net profit = EBT − tax every operating year', () => {
    for (const x of r.rows.filter((y) => y.phase === 'operation')) expect(x.netProfit).toBeCloseTo(x.ebt - x.tax, 6);
  });
});

test('Omani social insurance stops at a salary of OMR 3,000 a month', () => {
  const rates = { socialOmani: 0.155, socialExpat: 0.03, expatOverhead: 0.3 };
  expect(staffCost({ count: 1, monthlySalary: 1000, omani: true }, rates)).toBeCloseTo(12 * 1155, 6);
  expect(staffCost({ count: 1, monthlySalary: 5000, omani: true }, rates)).toBeCloseTo(12 * (5000 + 0.155 * 3000), 6);
  expect(staffCost({ count: 2, monthlySalary: 500, omani: false }, rates)).toBeCloseTo(2 * 12 * 500 * 1.33, 6);
});
