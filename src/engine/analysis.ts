import { mulberry32, npv, percentile, triangular } from './finance';
import { projectNpv, runCore, runModel } from './model';
import type { ModelInputs, ModelResult } from './types';

/** A sensitivity driver: how to perturb inputs, and the defensible range with its justification. */
export interface Driver {
  key: string;
  label: string;
  low: number; // relative change, e.g. -0.2
  high: number;
  basis: string; // why this range
  apply: (i: ModelInputs, rel: number) => ModelInputs;
}

const scaleRm = (i: ModelInputs, f: number) => ({ ...i, rawMaterials: i.rawMaterials.map((r) => ({ ...r, price: r.price * f })) });
const scaleLabour = (i: ModelInputs, f: number) => ({ ...i, labour: i.labour.map((l) => ({ ...l, monthlySalary: l.monthlySalary * f })) });

export const DRIVERS: Driver[] = [
  { key: 'price', label: 'Product selling price', low: -0.2, high: 0.2, basis: 'Commodity/product price volatility; ±20% approximates one standard deviation of annual changes for industrial commodities. Narrow it when an offtake contract exists.', apply: (i, r) => ({ ...i, price: i.price * (1 + r), byProducts: i.byProducts.map((b) => ({ ...b, price: b.price * (1 + r) })) }) },
  { key: 'rm', label: 'Raw material prices', low: -0.2, high: 0.25, basis: 'Feedstock price volatility (asymmetric upside risk for imported inputs).', apply: (i, r) => scaleRm(i, 1 + r) },
  { key: 'capex', label: 'Capital investment', low: -0.2, high: 0.3, basis: 'AACE 18R-97 Class 4 estimate accuracy: −15/−30% to +20/+50%. Mid-band used.', apply: (i, r) => ({ ...i, equipmentCost: i.equipmentCost * (1 + r), otherCapex: i.otherCapex.map((o) => ({ ...o, amount: o.amount * (1 + r) })), sitePrep: i.sitePrep * (1 + r) }) },
  { key: 'electricity', label: 'Electricity price', low: -0.3, high: 0.3, basis: 'CRT rates are re-set annually by APSR; ±30% band around the 25 bz/kWh non-residential rate.', apply: (i, r) => ({ ...i, electricityPrice: i.electricityPrice * (1 + r) }) },
  { key: 'gas', label: 'Natural gas price', low: -0.15, high: 0.45, basis: 'No public industrial tariff; USD 3.0–5.0/MMBtu negotiated range around 3.5.', apply: (i, r) => ({ ...i, gasPriceUsd: i.gasPriceUsd * (1 + r) }) },
  { key: 'water', label: 'Water price', low: -0.2, high: 0.2, basis: 'Regulated tariff; ±20% covers tariff revisions and bulk vs network supply.', apply: (i, r) => ({ ...i, waterPrice: i.waterPrice * (1 + r) }) },
  { key: 'labour', label: 'Labour cost', low: -0.15, high: 0.2, basis: 'Salary benchmarks are estimates; Omanisation mix and mandatory increments raise upside.', apply: (i, r) => scaleLabour(i, 1 + r) },
  { key: 'utilisation', label: 'Operating availability / utilisation', low: -0.15, high: 0.05, basis: 'Plants rarely exceed nameplate; first-of-a-kind plants under-perform.', apply: (i, r) => ({ ...i, utilisation: Math.min(1, i.utilisation * (1 + r)) }) },
  { key: 'demand', label: 'Market demand (saleable share)', low: -0.2, high: 0.0, basis: 'Downside only: not all production can be sold at the assumed price.', apply: (i, r) => ({ ...i, salesFraction: Math.min(1, i.salesFraction * (1 + r)) }) },
  { key: 'discount', label: 'Discount rate', low: -0.2, high: 0.2, basis: 'Cost-of-capital uncertainty (±20% relative ≈ ±1.5–2 percentage points).', apply: (i, r) => ({ ...i, discountRateOverride: (i.discountRateOverride ?? null) === null ? null : (i.discountRateOverride as number) * (1 + r), costOfEquity: i.costOfEquity * (1 + r), interestRate: i.interestRate * (1 + r) }) },
  { key: 'inflation', label: 'Cost inflation', low: -0.01, high: 0.02, basis: 'Absolute change in annual cost escalation (CBO: 1.0% in 2025, 2.6% projected 2026).', apply: (i, r) => ({ ...i, costEscalation: i.costEscalation + r, labourEscalation: i.labourEscalation + r }) },
  { key: 'delay', label: 'Construction delay', low: 0, high: 1, basis: 'One-year delay with the same total CAPEX (common in greenfield projects).', apply: (i, r) => (r > 0 ? { ...i, constructionYears: i.constructionYears + 1, capexPhasing: [...i.capexPhasing.map((p) => p * 0.85), 0.15 * i.capexPhasing.reduce((a, b) => a + b, 0)] } : i) },
];

export interface TornadoBar {
  key: string;
  label: string;
  low: number;
  high: number;
  npvLow: number;
  npvHigh: number;
  swing: number;
  basis: string;
}

export function tornado(i: ModelInputs, drivers = DRIVERS): { base: number; bars: TornadoBar[] } {
  const base = projectNpv(i);
  const bars = drivers
    .filter((d) => relevant(i, d.key))
    .map((d) => {
      const npvLow = projectNpv(d.apply(i, d.low));
      const npvHigh = projectNpv(d.apply(i, d.high));
      return { key: d.key, label: d.label, low: d.low, high: d.high, npvLow, npvHigh, swing: Math.abs(npvHigh - npvLow), basis: d.basis };
    })
    .sort((a, b) => b.swing - a.swing);
  return { base, bars };
}

function relevant(i: ModelInputs, key: string): boolean {
  if (key === 'rm') return i.rawMaterials.length > 0;
  if (key === 'gas') return i.gasMMBtuPerUnit > 0;
  if (key === 'water') return i.waterM3PerUnit > 0;
  if (key === 'electricity') return i.electricityKwhPerUnit > 0;
  if (key === 'labour') return i.labour.length > 0;
  return true;
}

/** Spider data: NPV at relative changes −30…+30% for the main drivers. */
export function spider(i: ModelInputs, keys = ['price', 'rm', 'capex', 'electricity', 'utilisation', 'labour']): { rel: number; [k: string]: number }[] {
  const steps = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3];
  const ds = DRIVERS.filter((d) => keys.includes(d.key) && relevant(i, d.key));
  return steps.map((rel) => {
    const row: { rel: number; [k: string]: number } = { rel };
    for (const d of ds) row[d.key] = projectNpv(d.apply(i, rel));
    return row;
  });
}

export interface ScenarioDef {
  key: 'pessimistic' | 'base' | 'optimistic';
  label: string;
  changes: Record<string, number>; // driver key -> relative change
}

export const SCENARIOS: ScenarioDef[] = [
  { key: 'pessimistic', label: 'Pessimistic', changes: { price: -0.15, rm: 0.15, capex: 0.25, utilisation: -0.1, demand: -0.1, electricity: 0.2, gas: 0.3, labour: 0.1 } },
  { key: 'base', label: 'Realistic (base)', changes: {} },
  { key: 'optimistic', label: 'Optimistic', changes: { price: 0.1, rm: -0.1, capex: -0.1, utilisation: 0.05, electricity: -0.1, gas: -0.1 } },
];

export function applyChanges(i: ModelInputs, changes: Record<string, number>): ModelInputs {
  let x = i;
  for (const [k, r] of Object.entries(changes)) {
    const d = DRIVERS.find((dd) => dd.key === k);
    if (d) x = d.apply(x, r);
  }
  return x;
}

export function scenarios(i: ModelInputs, defs = SCENARIOS): { def: ScenarioDef; result: ModelResult }[] {
  return defs.map((def) => ({ def, result: runModel(applyChanges(i, def.changes)) }));
}

export interface MonteCarloResult {
  n: number;
  npvs: number[];
  p10: number;
  p50: number;
  p90: number;
  mean: number;
  probPositive: number;
  histogram: { x0: number; x1: number; count: number }[];
  irrP50: number | null;
}

/** Monte Carlo on NPV with independent triangular distributions over each driver's defensible range. */
export function monteCarlo(i: ModelInputs, n = 1000, seed = 20261208): MonteCarloResult {
  const rnd = mulberry32(seed);
  const ds = DRIVERS.filter((d) => relevant(i, d.key) && !['discount', 'delay', 'inflation'].includes(d.key));
  const npvs: number[] = [];
  for (let k = 0; k < n; k++) {
    let x = i;
    for (const d of ds) x = d.apply(x, triangular(rnd(), d.low, 0, d.high));
    const core = runCore(x);
    npvs.push(npv(core.discountRate, core.rows.map((r) => r.fcffUnlevered)));
  }
  const sorted = [...npvs].sort((a, b) => a - b);
  const bins = 24;
  const lo = sorted[0];
  const hi = sorted[sorted.length - 1];
  const w = (hi - lo) / bins || 1;
  const histogram = Array.from({ length: bins }, (_, b) => ({ x0: lo + b * w, x1: lo + (b + 1) * w, count: 0 }));
  for (const v of npvs) histogram[Math.min(bins - 1, Math.floor((v - lo) / w))].count++;
  return {
    n,
    npvs,
    p10: percentile(sorted, 0.1),
    p50: percentile(sorted, 0.5),
    p90: percentile(sorted, 0.9),
    mean: npvs.reduce((a, b) => a + b, 0) / n,
    probPositive: npvs.filter((v) => v > 0).length / n,
    histogram,
    irrP50: null,
  };
}

/** Break-even chart data: revenue and total cost vs utilisation (steady state, base-year prices). */
export function breakEvenCurve(r: ModelResult): { util: number; revenue: number; totalCost: number; fixedCost: number }[] {
  const i = r.inputs;
  const mk = r.opex.variable.find((v) => v.key === 'marketing')!;
  const prod = i.capacity * i.utilisation * i.salesFraction;
  const varPer = prod > 0 ? (r.opex.variableAnnual - mk.annual) / prod : 0;
  const byPer = i.byProducts.reduce((s, b) => s + b.qtyPerUnit * b.price, 0);
  const op = r.rows.filter((x) => x.phase === 'operation');
  const avgDep = op.slice(0, -1).reduce((s, x) => s + x.depreciation, 0) / Math.max(1, op.length - 1);
  const avgInt = op.reduce((s, x) => s + x.interest, 0) / op.length;
  const fixed = r.opex.fixedAnnual + avgDep + avgInt;
  return Array.from({ length: 21 }, (_, k) => {
    const u = k / 20;
    const q = i.capacity * u;
    const revenue = q * (i.price + byPer);
    return { util: u * 100, revenue, totalCost: fixed + q * varPer + i.marketingPctRevenue * q * i.price, fixedCost: fixed };
  });
}

/** The point at which a driver turns NPV to zero (feasibility threshold), as a relative change. */
export function npvThreshold(i: ModelInputs, key: string): number | null {
  const d = DRIVERS.find((x) => x.key === key);
  if (!d) return null;
  const f = (r: number) => projectNpv(d.apply(i, r));
  const a = -0.9;
  const b = 3;
  const fa = f(a);
  const fb = f(b);
  if (fa * fb > 0) return null;
  let lo = a;
  let hi = b;
  let flo = fa;
  for (let k = 0; k < 80; k++) {
    const m = (lo + hi) / 2;
    const fm = f(m);
    if (flo * fm <= 0) hi = m;
    else {
      lo = m;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}
