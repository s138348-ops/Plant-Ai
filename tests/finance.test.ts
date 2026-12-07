import { describe, expect, it } from 'vitest';
import { crf, decliningBalance, irr, loanSchedule, npv, paybackFromStart, straightLine } from '../src/engine/finance';
import { computeTax, runModel } from '../src/engine/model';
import { FACTOR_PRESETS } from '../src/data/templates';
import type { ModelInputs } from '../src/engine/types';

// Independent benchmark values computed by hand / textbook closed forms.
describe('financial primitives (textbook benchmarks)', () => {
  it('NPV of −1000 then 5 × 300 at 10% = 137.236', () => {
    // 300 × annuity factor (1 − 1.1^−5)/0.1 = 300 × 3.790787 = 1137.236
    expect(npv(0.1, [-1000, 300, 300, 300, 300, 300])).toBeCloseTo(137.236, 2);
  });
  it('IRR of −1000, 5 × 300 = 15.238%', () => {
    expect(irr([-1000, 300, 300, 300, 300, 300])!).toBeCloseTo(0.152382, 5);
  });
  it('IRR of −100, 110 = 10%', () => {
    expect(irr([-100, 110])!).toBeCloseTo(0.1, 8);
  });
  it('IRR undefined without sign change', () => {
    expect(irr([100, 100])).toBeNull();
  });
  it('payback with interpolation: −1000, 300, 300, 300, 300 → 3.333 y', () => {
    expect(paybackFromStart([-1000, 300, 300, 300, 300])!).toBeCloseTo(3.3333, 3);
  });
  it('capital recovery factor (8%, 25 y) = 0.093679', () => {
    expect(crf(0.08, 25)).toBeCloseTo(0.0936788, 6);
  });
  it('straight-line and declining-balance depreciation', () => {
    expect(straightLine(1000, 100, 9, 10)).toEqual([100, 100, 100, 100, 100, 100, 100, 100, 100, 0]);
    const db = decliningBalance(1000, 0.15, 3);
    expect(db[0]).toBeCloseTo(150);
    expect(db[1]).toBeCloseTo(127.5);
    expect(db[2]).toBeCloseTo(108.375);
  });
  it('annuity loan repays fully; payment = P × CRF', () => {
    const L = loanSchedule([1000, 0, 0, 0, 0, 0], 0.06, 1, 0, 5, 6);
    const pay = 1000 * 1.03 * 0; // placeholder for clarity
    expect(pay).toBe(0);
    expect(L.balance[5]).toBeCloseTo(0, 6);
    const totalPrincipal = L.principal.reduce((a, b) => a + b, 0);
    expect(totalPrincipal).toBeCloseTo(1000, 6);
    // first repayment year: payment = 1000 × CRF(6%,5) = 237.396; interest = 60
    expect(L.interest[1] + L.principal[1]).toBeCloseTo(237.396, 2);
  });
});

describe('Oman tax rules', () => {
  it('15% CIT, no holiday', () => {
    expect(computeTax([100, 100], 0.15, 0, 5).tax).toEqual([15, 15]);
  });
  it('losses carried forward up to 5 years', () => {
    const r = computeTax([-100, 40, 40, 40], 0.15, 0, 5);
    expect(r.taxable).toEqual([0, 0, 0, 20]);
    expect(r.tax[3]).toBeCloseTo(3);
  });
  it('losses expire after 5 years', () => {
    const r = computeTax([-100, 0, 0, 0, 0, 0, 0, 50], 0.15, 0, 5);
    expect(r.tax[7]).toBeCloseTo(7.5);
  });
  it('tax holiday exempts profits; early losses carried indefinitely', () => {
    const r = computeTax([-50, 30, 30, 100, 100], 0.15, 3, 5);
    expect(r.tax.slice(0, 3)).toEqual([0, 0, 0]);
    // 50 loss from exemption year 1 offsets year-4 profit
    expect(r.taxable[3]).toBeCloseTo(50);
    expect(r.tax[4]).toBeCloseTo(15);
  });
});

const zeroFactors = { ...FACTOR_PRESETS.fluid, installation: 0, instrumentation: 0, piping: 0, electrical: 0, buildings: 0, yard: 0, serviceFacilities: 0, engineering: 0, construction: 0, legal: 0, contractorFee: 0, contingency: 0 };

function simpleInputs(over: Partial<ModelInputs> = {}): ModelInputs {
  return {
    productName: 'widget', unit: 't', capacity: 1000, operatingHours: 8000, utilisation: 1, rampUp: [], constructionYears: 1, capexPhasing: [1], lifetime: 5, baseYear: 2027,
    equipmentCost: 1000, importedEquipmentShare: 0, factors: zeroFactors, landArea: 0, landPurchase: 0, sitePrep: 0, otherCapex: [], startupPct: 0, workingCapitalPct: 0, salvagePct: 0,
    rawMaterials: [], electricityKwhPerUnit: 0, electricityPrice: 0, waterM3PerUnit: 0, waterPrice: 0, gasMMBtuPerUnit: 0, gasPriceUsd: 0, fuelLPerUnit: 0, fuelPrice: 0, consumablesPerUnit: 0, packagingPerUnit: 0,
    transportKmToMarket: 0, transportTonnesPerUnit: 0, freightRate: 0, otherVariablePerUnit: 0, byProducts: [], labour: [], socialOmani: 0, socialExpat: 0, expatOverhead: 0, maintenancePct: 0, insurancePct: 0, landRentPerM2: 0,
    adminPctOfLabour: 0, licencesAnnual: 0, otherFixedAnnual: 0, marketingPctRevenue: 0, price: 0.3, salesFraction: 1, priceEscalation: 0, costEscalation: 0, labourEscalation: 0, citRate: 0, taxHolidayYears: 0, lossCarryForwardYears: 5,
    depBuildingRate: 0.04, depMachineryRate: 0.15, customsRate: 0.05, customsExempt: false, vatRate: 0.05, vatMode: 'zoneZeroRated', debtFraction: 0, interestRate: 0.06, loanTenor: 5, graceYears: 0, costOfEquity: 0.1, discountRateOverride: 0.1, inflation: 0,
    ...over,
  };
}

describe('integrated model vs closed-form benchmark', () => {
  it('no-tax project reproduces the textbook NPV and IRR', () => {
    // CAPEX 1000 at t=0; revenue 1000 t × 0.3 = 300/yr for 5 years.
    const r = runModel(simpleInputs());
    expect(r.kpis.tci).toBeCloseTo(1000);
    expect(r.rows.map((x) => x.fcffUnlevered)).toEqual([-1000, 300, 300, 300, 300, 300]);
    expect(r.kpis.npv).toBeCloseTo(137.236, 2);
    expect(r.kpis.irr!).toBeCloseTo(0.152382, 5);
    expect(r.kpis.paybackSimple!).toBeCloseTo(3.3333, 3);
  });
  it('MSP gives NPV = 0: price = 1000 / 3.790787 / 1000 = 0.263797', () => {
    const r = runModel(simpleInputs());
    expect(r.kpis.msp!).toBeCloseTo(0.263797, 5);
  });
  it('15% tax with machinery declining balance + final-year balancing allowance', () => {
    const r = runModel(simpleInputs({ citRate: 0.15 }));
    // depreciation: 150, 127.5, 108.375, 92.119, remaining 522.006 in year 5 (balancing, salvage 0)
    const dep = r.rows.slice(1).map((x) => x.depreciation);
    expect(dep[0]).toBeCloseTo(150);
    expect(dep.reduce((a, b) => a + b, 0)).toBeCloseTo(1000, 6);
    // Independent calculation of FCFF = 300 − 0.15 × max(0, 300 − dep)
    const fcff = dep.map((d) => 300 - 0.15 * Math.max(0, 300 - d));
    r.rows.slice(1).forEach((row, k) => expect(row.fcffUnlevered).toBeCloseTo(fcff[k], 6));
  });
  it('customs is capitalised once; zone exemption removes it', () => {
    const a = runModel(simpleInputs({ importedEquipmentShare: 1 }));
    expect(a.capex.customsOnEquipment).toBeCloseTo(50);
    const b = runModel(simpleInputs({ importedEquipmentShare: 1, customsExempt: true }));
    expect(b.capex.customsOnEquipment).toBe(0);
  });
  it('non-recoverable VAT is capitalised; recoverable VAT is a timing item that nets to zero', () => {
    const nr = runModel(simpleInputs({ vatMode: 'nonRecoverable' }));
    expect(nr.capex.nonRecoverableVat).toBeCloseTo(50);
    const rc = runModel(simpleInputs({ vatMode: 'recoverable' }));
    const vatSum = rc.rows.reduce((s, x) => s + x.vatTiming, 0);
    expect(vatSum).toBeCloseTo(0, 6);
    expect(rc.rows[0].vatTiming).toBeCloseTo(-50);
    expect(rc.rows[1].vatTiming).toBeCloseTo(50);
  });
  it('working capital is invested and fully recovered', () => {
    const r = runModel(simpleInputs({ workingCapitalPct: 0.1 }));
    const s = r.rows.reduce((a, x) => a + x.workingCapitalChange, 0);
    expect(s).toBeCloseTo(0, 6);
    expect(r.rows[1].workingCapitalChange).toBeCloseTo(100);
  });
  it('break-even utilisation = fixed / contribution', () => {
    const r = runModel(simpleInputs({ otherFixedAnnual: 60, otherVariablePerUnit: 0.1, depMachineryRate: 0 , salvagePct: 0}));
    // fixed 60 + avg dep (first 4 years: 0) ⇒ 60; contribution 1000 × (0.3 − 0.1) = 200 ⇒ 30%
    expect(r.kpis.breakEvenUtilisation!).toBeCloseTo(0.3, 6);
  });
});
