// Preliminary conceptual engineering: material & energy balance, utilities, emissions, plant area,
// renewable supply options, location comparison, feasibility classification and quantified recommendations.
import { LOCATIONS, val, type Location } from '../data/db';
import type { Template } from '../data/templates';
import { applyChanges, monteCarlo, SCENARIOS, scenarios, tornado } from './analysis';
import { buildInputs, pvLcoe, type ProjectSpec } from './builder';
import { crf } from './finance';
import { runModel } from './model';
import type { ModelInputs, ModelResult } from './types';

// ---------------------------------------------------------------- material & energy balance
export interface BalanceRow { stream: string; direction: 'in' | 'out'; kind: 'raw' | 'product' | 'byproduct' | 'loss' | 'utility'; perUnit: number; unit: string; perHour: number; perYear: number }

export function materialBalance(i: ModelInputs, t: Template): { rows: BalanceRow[]; closure: number | null; massBasis: boolean; hoursAtLoad: number } {
  const prod = i.capacity * i.utilisation * i.salesFraction;
  const hours = i.operatingHours > 0 ? i.operatingHours : 8000;
  const rows: BalanceRow[] = [];
  const add = (stream: string, direction: 'in' | 'out', kind: BalanceRow['kind'], perUnit: number, unit: string) =>
    rows.push({ stream, direction, kind, perUnit, unit, perHour: (perUnit * prod) / hours, perYear: perUnit * prod });
  for (const r of i.rawMaterials) add(r.name, 'in', 'raw', r.qtyPerUnit, r.unit);
  if (t.id === 'green_ammonia') {
    add('Hydrogen (from electrolysis)', 'in', 'raw', 0.1776, 't');
    add('Nitrogen (from ASU)', 'in', 'raw', 0.8224, 't');
    add('Water to electrolysis', 'in', 'utility', 1.6, 'm³');
  }
  add(i.productName, 'out', 'product', 1, i.unit);
  for (const b of i.byProducts) add(b.name, 'out', 'byproduct', b.qtyPerUnit, b.unit);
  // Closure check for mass-based processes (all streams in tonnes)
  const massIn = rows.filter((r) => r.direction === 'in' && r.unit === 't' && r.kind === 'raw').reduce((s, r) => s + r.perUnit, 0);
  const massOut = rows.filter((r) => r.direction === 'out' && r.unit === 't' && r.kind !== 'loss' && !(t.id === 'green_ammonia' && r.kind === 'byproduct')).reduce((s, r) => s + r.perUnit, 0) * (i.unit === 't' ? 1 : 0);
  const massBasis = i.unit === 't' && massIn > 0;
  let closure: number | null = null;
  if (massBasis) {
    const loss = massIn - massOut;
    if (t.id !== 'green_ammonia' && Math.abs(loss) > 1e-9) add('Losses, moisture & rejects (by difference)', 'out', 'loss', loss, 't');
    closure = massIn > 0 ? (massOut + Math.max(0, massIn - massOut)) / massIn : null;
  }
  return { rows, closure, massBasis, hoursAtLoad: hours };
}

export interface UtilitySummary {
  electricityMWh: number;
  averageLoadKW: number;
  waterM3: number;
  gasMMBtu: number;
  gasHeatMW: number;
  fuelL: number;
  co2Scope1: number;
  co2Scope2: number;
  co2Total: number;
  co2PerUnit: number;
}

export function utilities(i: ModelInputs, gridElectricity = true): UtilitySummary {
  const prod = i.capacity * i.utilisation * i.salesFraction;
  const electricityMWh = (i.electricityKwhPerUnit * prod) / 1000;
  const hours = i.operatingHours || 8000;
  const gas = i.gasMMBtuPerUnit * prod;
  const fuel = i.fuelLPerUnit * prod;
  const s1 = gas * val('emis.gas') + fuel * val('emis.diesel');
  const s2 = gridElectricity ? electricityMWh * val('grid.emission_factor') : 0;
  return {
    electricityMWh,
    averageLoadKW: (electricityMWh * 1000) / hours,
    waterM3: i.waterM3PerUnit * prod,
    gasMMBtu: gas,
    gasHeatMW: (gas * 0.293071) / hours,
    fuelL: fuel,
    co2Scope1: s1,
    co2Scope2: s2,
    co2Total: s1 + s2,
    co2PerUnit: prod > 0 ? (s1 + s2) / prod : 0,
  };
}

// ---------------------------------------------------------------- plant area & block layout
export interface AreaItem { key: string; label: string; area: number; color: string; basis: string }

const AREA_SPLITS: Record<string, [string, string, number][]> = {
  process: [['production', 'Production / process area', 0.28], ['rawStorage', 'Raw material storage', 0.08], ['productStorage', 'Product storage', 0.08], ['utilities', 'Utilities (power, water, cooling)', 0.07], ['warehouse', 'Warehouse & spares', 0.04], ['admin', 'Administration & amenities', 0.03], ['maintenance', 'Maintenance workshop', 0.03], ['roads', 'Internal roads & parking', 0.12], ['loading', 'Loading / unloading', 0.04], ['waste', 'Waste treatment', 0.03], ['safety', 'Safety separation & green belt', 0.08], ['expansion', 'Future expansion', 0.12]],
  food: [['production', 'Processing hall', 0.3], ['rawStorage', 'Raw material reception & storage', 0.1], ['productStorage', 'Cold / finished goods storage', 0.12], ['utilities', 'Utilities', 0.05], ['warehouse', 'Packaging warehouse', 0.05], ['admin', 'Administration, lab & amenities', 0.05], ['maintenance', 'Maintenance', 0.02], ['roads', 'Internal roads & parking', 0.12], ['loading', 'Loading docks', 0.05], ['waste', 'Wastewater pre-treatment', 0.03], ['safety', 'Buffer / landscaping', 0.03], ['expansion', 'Future expansion', 0.08]],
  water: [['production', 'RO / treatment building', 0.25], ['rawStorage', 'Intake & pre-treatment', 0.15], ['productStorage', 'Product water storage', 0.15], ['utilities', 'Electrical substation', 0.07], ['warehouse', 'Chemical store', 0.04], ['admin', 'Control room & admin', 0.03], ['maintenance', 'Workshop', 0.03], ['roads', 'Roads', 0.1], ['loading', 'Chemical unloading', 0.02], ['waste', 'Brine & sludge handling', 0.06], ['safety', 'Buffer', 0.04], ['expansion', 'Future expansion', 0.06]],
  energy: [['production', 'PV arrays (incl. row spacing)', 0.86], ['utilities', 'Inverter stations & substation', 0.02], ['admin', 'O&M building & control room', 0.003], ['warehouse', 'Spares store', 0.002], ['roads', 'Access roads & perimeter', 0.06], ['safety', 'Fire breaks & security buffer', 0.035], ['expansion', 'Future expansion', 0.02]],
  agri: [['production', 'Greenhouse growing area', 0.72], ['utilities', 'RO, fertigation & cooling plant', 0.04], ['productStorage', 'Pack-house & cold room', 0.05], ['admin', 'Office & staff amenities', 0.02], ['roads', 'Roads & parking', 0.08], ['waste', 'Compost & drain-water ponds', 0.03], ['expansion', 'Future expansion', 0.06]],
  logistics: [['production', 'Warehouse building (ambient + cold)', 0.5], ['loading', 'Truck docks & yard', 0.2], ['admin', 'Office', 0.03], ['utilities', 'Refrigeration plant & substation', 0.04], ['roads', 'Roads & parking', 0.15], ['expansion', 'Future expansion', 0.08]],
  commercial: [['production', 'Customer seating area', 0.55], ['utilities', 'Bar & kitchen', 0.25], ['rawStorage', 'Storage & cold room', 0.1], ['admin', 'Staff room & washrooms', 0.1]],
  service: [['production', 'Open-plan workspace', 0.6], ['admin', 'Meeting rooms & reception', 0.2], ['utilities', 'Server / IT room', 0.05], ['rawStorage', 'Storage & amenities', 0.15]],
};

const AREA_COLORS: Record<string, string> = {
  production: '#3b6fb6', rawStorage: '#8a6d3b', productStorage: '#b5893a', utilities: '#6f5bb5', warehouse: '#7d8691', admin: '#2f8f83', maintenance: '#a65d57', roads: '#b9bec5', loading: '#c98b2b', waste: '#7a9a3a', safety: '#5aa469', expansion: '#d7dbe0',
};

export function areaEstimate(i: ModelInputs, t: Template): { total: number; items: AreaItem[]; builtUpShare: number; hectares: number; basis: string } {
  const split = AREA_SPLITS[t.kind] ?? AREA_SPLITS.process;
  const total = i.landArea;
  const items = split.map(([key, label, f]) => ({ key, label, area: Math.round(total * f), color: AREA_COLORS[key] ?? '#999', basis: `${(f * 100).toFixed(1)}% of plot (typical allocation for ${t.kind} facilities)` }));
  const built = items.filter((x) => !['roads', 'safety', 'expansion'].includes(x.key)).reduce((s, x) => s + x.area, 0);
  return { total, items, builtUpShare: total > 0 ? built / total : 0, hectares: total / 10000, basis: 'Functional allocation percentages are conceptual planning ratios (cf. Mecklenburgh, Process Plant Layout; ISO/industry spacing guidance). Plot total from archetype reference area scaled with capacity.' };
}

export interface Block { key: string; label: string; x: number; y: number; w: number; h: number; color: string; area: number }

/** Simple strip-packing of functional areas into a rectangular plot (aspect ≈ 1.5 : 1). */
export function blockLayout(items: AreaItem[], aspect = 1.5): { width: number; height: number; blocks: Block[] } {
  const total = items.reduce((s, x) => s + x.area, 0) || 1;
  const width = Math.sqrt(total * aspect);
  const height = total / width;
  const sorted = [...items].sort((a, b) => b.area - a.area);
  const blocks: Block[] = [];
  // squarified-like: fill columns left→right
  let x = 0;
  let remaining = [...sorted];
  while (remaining.length) {
    const remArea = remaining.reduce((s, r) => s + r.area, 0);
    const remWidth = width - x;
    // choose a column of k items whose aspect ratios are closest to 1
    let bestK = 1;
    let bestScore = Infinity;
    for (let k = 1; k <= Math.min(4, remaining.length); k++) {
      const colArea = remaining.slice(0, k).reduce((s, r) => s + r.area, 0);
      const colW = Math.max(1e-6, (colArea / remArea) * remWidth);
      const worst = Math.max(...remaining.slice(0, k).map((r) => { const h = r.area / colW; return Math.max(h / colW, colW / h); }));
      if (worst < bestScore) { bestScore = worst; bestK = k; }
    }
    const col = remaining.slice(0, bestK);
    const colArea = col.reduce((s, r) => s + r.area, 0);
    const colW = remaining.length === bestK ? remWidth : (colArea / remArea) * remWidth;
    let y = 0;
    for (const r of col) {
      const h = colArea > 0 ? (r.area / colArea) * height : 0;
      blocks.push({ key: r.key, label: r.label, x, y, w: colW, h, color: r.color, area: r.area });
      y += h;
    }
    x += colW;
    remaining = remaining.slice(bestK);
  }
  return { width, height, blocks };
}

// ---------------------------------------------------------------- renewable energy assessment
export interface RenewableOption { key: string; label: string; capacityKW: number; capex: number; annualOm: number; energyMWh: number; lcoe: number; landHa: number; co2Avoided: number; coverage: number; notes: string }

export function renewableOptions(annualMWh: number, loc: Location, discount: number, gridPrice: number): { options: RenewableOption[]; gridAnnualCost: number; crfUsed: number } {
  const fx = val('fx.usd_omr');
  const life = 25;
  const k = crf(discount, life);
  const ef = val('grid.emission_factor');
  const pvKW = (annualMWh * 1000) / loc.pvYield;
  const pvCapex = pvKW * val('pv.capex') * fx;
  const pvOm = pvKW * val('pv.om') * fx;
  const pvLc = (pvCapex * k + pvOm) / (annualMWh * 1000);
  // Daytime-only PV covers ≈ 35–45% of a flat 24 h load without storage; with 4-h BESS ≈ 55–65% (screening assumption).
  const directShare = 0.4;
  const opts: RenewableOption[] = [
    { key: 'grid', label: 'Grid supply (APSR tariff)', capacityKW: 0, capex: 0, annualOm: annualMWh * 1000 * gridPrice, energyMWh: annualMWh, lcoe: gridPrice, landHa: 0, co2Avoided: 0, coverage: 0, notes: 'Regulated non-residential / CRT tariff.' },
    { key: 'pv_net', label: 'Solar PV sized for 100% annual energy (net-billing / grid as buffer)', capacityKW: pvKW, capex: pvCapex, annualOm: pvOm, energyMWh: annualMWh, lcoe: pvLc, landHa: (pvKW / 1000) * 1.7, co2Avoided: annualMWh * ef, coverage: 1, notes: `Specific yield ${loc.pvYield} kWh/kWp/yr (${loc.pvYieldMethod}). Requires APSR approval for grid export/net-billing.` },
  ];
  const hybPvKW = pvKW * 0.7;
  const bessKWh = (annualMWh * 1000) / 365 * 0.2; // store 20% of daily energy
  const hybCapex = hybPvKW * val('pv.capex') * fx + bessKWh * val('bess.capex') * fx;
  const hybEnergy = Math.min(annualMWh, hybPvKW * loc.pvYield / 1000) * 0.92;
  const hybOm = hybPvKW * val('pv.om') * fx + hybCapex * 0.01;
  const resid = annualMWh - hybEnergy;
  const hybLc = (hybCapex * k + hybOm + resid * 1000 * gridPrice) / (annualMWh * 1000);
  opts.push({ key: 'hybrid', label: 'Hybrid: PV (70%) + battery + grid top-up', capacityKW: hybPvKW, capex: hybCapex, annualOm: hybOm, energyMWh: annualMWh, lcoe: hybLc, landHa: (hybPvKW / 1000) * 1.7, co2Avoided: hybEnergy * ef, coverage: hybEnergy / annualMWh, notes: `Battery ${(bessKWh / 1000).toFixed(1)} MWh (screening). Direct-use PV share without storage ≈ ${(directShare * 100).toFixed(0)}% of a flat load.` });
  if (loc.windMs >= 5) {
    const cf = Math.min(0.42, Math.max(0.18, 0.087 * loc.windMs - 0.18)); // screening relation CF(v) for modern turbines
    const wKW = (annualMWh * 1000) / (cf * 8760);
    const wCapex = wKW * val('wind.capex') * fx;
    const wOm = wCapex * 0.025;
    opts.push({ key: 'wind', label: 'Onshore wind (screening)', capacityKW: wKW, capex: wCapex, annualOm: wOm, energyMWh: annualMWh, lcoe: (wCapex * k + wOm) / (annualMWh * 1000), landHa: (wKW / 1000) * 25, co2Avoided: annualMWh * ef, coverage: 1, notes: `Mean wind ${loc.windMs} m/s (${loc.windNote ?? 'estimate'}) ⇒ capacity factor ≈ ${(cf * 100).toFixed(0)}% (screening correlation). Verify with Global Wind Atlas / met-mast data. Land is shared (turbine spacing).` });
  }
  return { options: opts, gridAnnualCost: annualMWh * 1000 * gridPrice, crfUsed: k };
}

// ---------------------------------------------------------------- location comparison
export interface Criterion { key: string; label: string; weight: number; basis: string }
export const LOCATION_CRITERIA: Criterion[] = [
  { key: 'economics', label: 'Project NPV (full model run)', weight: 0.4, basis: 'NPV computed by the deterministic engine with location-specific land rent, tariffs, tax holiday, customs, VAT and logistics.' },
  { key: 'logistics', label: 'Distance to port / market', weight: 0.15, basis: 'Shorter road distance to the relevant port (exports) or Muscat (domestic).' },
  { key: 'labour', label: 'Labour availability', weight: 0.1, basis: 'Population and skills base (analyst score 1–5).' },
  { key: 'infrastructure', label: 'Infrastructure & utilities', weight: 0.1, basis: 'Port, roads, power/water/gas connections (analyst score 1–5; gas network availability).' },
  { key: 'supportingIndustry', label: 'Supporting industries & suppliers', weight: 0.1, basis: 'Industrial cluster and supplier base (analyst score 1–5).' },
  { key: 'incentives', label: 'Incentives (tax, customs, VAT)', weight: 0.1, basis: 'Statutory zone incentives applicable to new enterprises.' },
  { key: 'expansion', label: 'Land & future expansion', weight: 0.05, basis: 'Land bank availability (analyst score 1–5).' },
];

export interface LocationRow { loc: Location; result: ModelResult; scores: Record<string, number>; weighted: number; rank: number; npvDelta: number }

export function compareLocations(spec: ProjectSpec, weights?: Record<string, number>, ids?: string[]): LocationRow[] {
  const t = buildInputs(spec).template;
  const list = (ids ?? LOCATIONS.map((l) => l.id)).filter((id) => {
    if (t.kind === 'commercial' || t.kind === 'service') return ['muscat', 'rusayl', 'sohar_ic', 'nizwa', 'raysut_ic', 'khazaen'].includes(id);
    if (t.kind !== 'energy' && t.kind !== 'agri' && id === 'muscat') return false;
    return true;
  });
  const base = buildInputs(spec);
  const rows = list.map((id) => {
    const b = buildInputs(spec, id);
    const result = runModel(b.inputs, { computeMsp: false });
    return { loc: b.location, result, inputs: b.inputs, template: b.template };
  });
  const npvs = rows.map((r) => r.result.kpis.npv);
  const minN = Math.min(...npvs);
  const maxN = Math.max(...npvs);
  const w = Object.fromEntries(LOCATION_CRITERIA.map((c) => [c.key, weights?.[c.key] ?? c.weight]));
  const wsum = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  const dists = rows.map((r) => (r.template.market === 'export' ? r.loc.portKm : r.loc.muscatKm));
  const maxD = Math.max(...dists, 1);
  const baseNpv = runModel(base.inputs, { computeMsp: false }).kpis.npv;
  const out: LocationRow[] = rows.map((r, k) => {
    const inc = (r.inputs.taxHolidayYears > 0 ? 50 : 0) + (r.inputs.customsExempt ? 25 : 0) + (r.inputs.vatMode === 'zoneZeroRated' ? 25 : 0);
    const needsGas = r.template.gasMMBtuPerUnit > 0;
    const scores: Record<string, number> = {
      economics: maxN > minN ? ((r.result.kpis.npv - minN) / (maxN - minN)) * 100 : 50,
      logistics: 100 * (1 - dists[k] / maxD),
      labour: (r.loc.scores.labour - 1) * 25,
      infrastructure: Math.max(0, (r.loc.scores.infrastructure - 1) * 25 - (needsGas && !r.loc.gas ? 40 : 0)),
      supportingIndustry: (r.loc.scores.supportingIndustry - 1) * 25,
      incentives: inc,
      expansion: (r.loc.scores.expansion - 1) * 25,
    };
    const weighted = Object.entries(scores).reduce((s, [key, v]) => s + v * (w[key] ?? 0), 0) / wsum;
    return { loc: r.loc, result: r.result, scores, weighted, rank: 0, npvDelta: r.result.kpis.npv - baseNpv };
  });
  out.sort((a, b) => b.weighted - a.weighted).forEach((r, k) => (r.rank = k + 1));
  return out;
}

// ---------------------------------------------------------------- feasibility classification
export type FeasibilityClass = 'Highly feasible' | 'Feasible' | 'Conditionally feasible' | 'Currently not feasible' | 'Insufficient information for a reliable assessment';

export interface Decision {
  cls: FeasibilityClass;
  reasons: string[];
  criteria: { label: string; value: string; pass: boolean | null; rule: string }[];
  dataQuality: { score: number; shares: Record<string, number> };
  toBecomeFeasible: string[];
}

export function dataQuality(prov: Record<string, { cls: string }>, keys: string[]): { score: number; shares: Record<string, number> } {
  const weights: Record<string, number> = { official: 1, market: 0.9, user: 0.9, reference: 0.75, estimate: 0.45, ai: 0.35 };
  const present = keys.filter((k) => prov[k]);
  const shares: Record<string, number> = {};
  let s = 0;
  for (const k of present) {
    const c = prov[k].cls;
    shares[c] = (shares[c] ?? 0) + 1 / present.length;
    s += weights[c] ?? 0.4;
  }
  return { score: present.length ? s / present.length : 0, shares };
}

export const KEY_INPUTS = ['price', 'equipmentCost', 'electricityPrice', 'waterPrice', 'gasPriceUsd', 'labour', 'landRentPerM2', 'interestRate', 'costOfEquity', 'citRate', 'taxHolidayYears', 'salesFraction', 'capacity', 'factors', 'maintenancePct'];

export function decide(r: ModelResult, prov: Record<string, { cls: string }>, mcProbPositive: number, pessimisticNpv: number, optimisticNpv: number): Decision {
  const k = r.kpis;
  const dq = dataQuality(prov, KEY_INPUTS);
  const half = r.inputs.lifetime / 2;
  const criteria: Decision['criteria'] = [
    { label: 'Base-case NPV', value: fmtM(k.npv), pass: k.npv > 0, rule: 'NPV > 0 at the discount rate' },
    { label: 'Project return (IRR) vs minimum required return (WACC)', value: k.irr === null ? 'n/a' : `${(k.irr * 100).toFixed(1)}% vs ${(k.discountRate * 100).toFixed(1)}%`, pass: k.irr !== null && k.irr > k.discountRate, rule: 'IRR > discount rate (WACC)' },
    { label: 'Pessimistic-scenario NPV', value: fmtM(pessimisticNpv), pass: pessimisticNpv > 0, rule: 'NPV > 0 under the pessimistic scenario' },
    { label: 'Probability NPV > 0 (Monte Carlo)', value: `${(mcProbPositive * 100).toFixed(0)}%`, pass: mcProbPositive >= 0.7, rule: '≥ 70% of simulations positive' },
    { label: 'Discounted payback', value: k.paybackDiscounted === null ? 'not reached' : `${k.paybackDiscounted.toFixed(1)} yr`, pass: k.paybackDiscounted !== null && k.paybackDiscounted <= half, rule: `≤ half of project life (${half} yr)` },
    { label: 'Break-even utilisation', value: k.breakEvenUtilisation === null ? 'n/a' : `${(k.breakEvenUtilisation * 100).toFixed(0)}%`, pass: k.breakEvenUtilisation !== null && k.breakEvenUtilisation < 0.7, rule: '< 70% of capacity' },
    { label: 'Minimum DSCR', value: k.minDscr === null ? 'no debt' : k.minDscr.toFixed(2), pass: k.minDscr === null ? null : k.minDscr >= 1.2, rule: '≥ 1.20 (lender covenant)' },
    { label: 'Data quality index', value: `${(dq.score * 100).toFixed(0)} / 100`, pass: dq.score >= 0.5, rule: '≥ 50 (weighted by data class of key inputs)' },
  ];
  const reasons: string[] = [];
  const toBecome: string[] = [];
  let cls: FeasibilityClass;
  const strongIrr = k.irr !== null && k.irr >= k.discountRate + 0.05;
  if (dq.score < 0.4) {
    cls = 'Insufficient information for a reliable assessment';
    reasons.push('Most key inputs are AI assumptions or rough estimates; obtain quotations for price, equipment and utilities.');
  } else if (k.npv > 0 && pessimisticNpv > 0 && strongIrr && mcProbPositive >= 0.85 && (k.paybackDiscounted ?? 99) <= half) {
    cls = 'Highly feasible';
    reasons.push('Positive NPV even in the pessimistic scenario, IRR at least 5 points above the discount rate, and ≥ 85% probability of positive NPV.');
  } else if (k.npv > 0 && k.irr !== null && k.irr > k.discountRate && mcProbPositive >= 0.7) {
    cls = 'Feasible';
    reasons.push('Positive base-case NPV with IRR above the cost of capital and ≥ 70% probability of positive NPV.');
    if (pessimisticNpv <= 0) reasons.push('Pessimistic scenario is negative – manage the key risks identified in the tornado chart.');
  } else if (k.npv > 0 || optimisticNpv > 0) {
    cls = 'Conditionally feasible';
    reasons.push(k.npv > 0 ? 'Base-case NPV is positive but downside risk is high.' : 'Base case is negative but the optimistic scenario is positive – feasibility depends on achieving better conditions.');
  } else {
    cls = 'Currently not feasible';
    reasons.push('NPV is negative in the base and optimistic scenarios.');
  }
  if (k.npv <= 0) {
    if (k.msp !== null) toBecome.push(`Selling price must reach at least ${k.msp.toFixed(k.msp < 10 ? 3 : 0)} OMR/${r.inputs.unit} (MSP) vs ${r.inputs.price.toFixed(r.inputs.price < 10 ? 3 : 0)} assumed (+${(((k.msp / r.inputs.price) - 1) * 100).toFixed(0)}%).`);
  }
  if (dq.score < 0.6) toBecome.push('Replace estimated values with supplier quotations (equipment, raw materials, offtake price).');
  return { cls, reasons, criteria, dataQuality: dq, toBecomeFeasible: toBecome };
}

function fmtM(v: number) {
  return `${(v / 1e6).toFixed(2)} M OMR`;
}

// ---------------------------------------------------------------- quantified recommendations
export interface Recommendation { title: string; change: string; why: string; npvGain: number | null; benefit: string; risks: string; confidence: 'high' | 'medium' | 'low'; verify: string; apply?: { kind: 'location' | 'capacity' | 'incentive' | 'financing' | 'override'; value: any } }

export function recommendations(spec: ProjectSpec, locRows?: LocationRow[]): Recommendation[] {
  const b = buildInputs(spec);
  const base = runModel(b.inputs, { computeMsp: false });
  const recs: Recommendation[] = [];
  const npv0 = base.kpis.npv;

  // 1. Location
  const rows = locRows ?? compareLocations(spec);
  const bestEcon = [...rows].sort((a, c) => c.result.kpis.npv - a.result.kpis.npv)[0];
  if (bestEcon && bestEcon.loc.id !== b.location.id && bestEcon.result.kpis.npv - npv0 > Math.abs(npv0) * 0.02 + 1000) {
    recs.push({ title: `Consider ${bestEcon.loc.name} instead of ${b.location.name}`, change: `Relocate the project to ${bestEcon.loc.name}.`, why: `Lower land/utility/logistics costs and incentives: ${bestEcon.loc.advantages.slice(0, 2).join('; ')}.`, npvGain: bestEcon.result.kpis.npv - npv0, benefit: bestEcon.loc.advantages.join('; '), risks: bestEcon.loc.constraints.join('; '), confidence: 'medium', verify: 'Land availability and lease quotation from the zone operator; incentive eligibility.', apply: { kind: 'location', value: bestEcon.loc.id } });
  }
  // 2. Capacity scale
  if (b.template.kind !== 'commercial' && b.template.kind !== 'service') {
    const caps = [0.5, 1.5, 2].map((f) => {
      const cap = b.inputs.capacity * f;
      if (cap < b.template.capacityRange[0] || cap > b.template.capacityRange[1]) return null;
      const s = { ...spec, capacity: cap };
      return { f, cap, npv: runModel(buildInputs(s).inputs, { computeMsp: false }).kpis.npv };
    }).filter(Boolean) as { f: number; cap: number; npv: number }[];
    const best = caps.sort((a, c) => c.npv - a.npv)[0];
    if (best && best.npv > npv0 * 1.05 + 1000) {
      recs.push({ title: `${best.f > 1 ? 'Increase' : 'Reduce'} capacity to ${fmtQ(best.cap)} ${b.inputs.unit}/yr`, change: `Change design capacity by ×${best.f}.`, why: best.f > 1 ? 'Economies of scale (equipment cost scales with capacity^' + b.template.scaleExponent + ').' : 'Smaller plant reduces capital at risk relative to achievable sales.', npvGain: best.npv - npv0, benefit: best.f > 1 ? 'Lower unit cost' : 'Lower investment and market risk', risks: best.f > 1 ? 'Market must absorb the extra volume (not all output may sell).' : 'Higher unit cost.', confidence: 'low', verify: 'Market demand study and vendor quotes for the alternative size.', apply: { kind: 'capacity', value: best.cap } });
    }
  }
  // 3. Incentives
  if (!spec.incentives.industrialCustomsExemption && !b.inputs.customsExempt && ['process', 'food', 'agri', 'water'].includes(b.template.kind)) {
    const s = { ...spec, incentives: { ...spec.incentives, industrialCustomsExemption: true } };
    const n = runModel(buildInputs(s).inputs, { computeMsp: false }).kpis.npv;
    if (n > npv0) recs.push({ title: 'Apply for the industrial customs exemption', change: 'Obtain an industrial licence and request exemption via the Bayan system.', why: 'Machinery, spare parts and raw materials for licensed industry can be imported duty-free (Unified Customs Law RD 67/2003).', npvGain: n - npv0, benefit: 'Avoids 5% duty on imported equipment and inputs', risks: 'Approval required; goods cannot be diverted.', confidence: 'medium', verify: 'Oman Customs exemption conditions.', apply: { kind: 'incentive', value: 'industrialCustomsExemption' } });
  }
  // 4. Renewable electricity
  const elecShare = base.opex.variable.find((v) => v.key === 'electricity')!.annual / (base.opex.variableAnnual + base.opex.fixedAnnual || 1);
  if (elecShare > 0.08 && b.template.electricityTariff !== 'ppa') {
    const lc = pvLcoe(b.location, base.kpis.discountRate);
    if (lc < b.inputs.electricityPrice) {
      const s = { ...spec, overrides: { ...spec.overrides, electricityPrice: { value: b.inputs.electricityPrice * 0.6 + lc * 0.4, by: 'ai' as const, at: new Date().toISOString(), note: 'Blended: 40% on-site solar at LCOE + 60% grid', confidence: 'low' as const } } };
      const n = runModel(buildInputs(s).inputs, { computeMsp: false }).kpis.npv;
      recs.push({ title: 'Add on-site solar PV for daytime load', change: `Install PV to supply ≈ 40% of electricity at LCOE ≈ ${(lc * 1000).toFixed(1)} bz/kWh vs ${(b.inputs.electricityPrice * 1000).toFixed(1)} bz/kWh grid.`, why: `Electricity is ${(elecShare * 100).toFixed(0)}% of operating cost.`, npvGain: n - npv0, benefit: 'Lower energy cost and CO₂ emissions', risks: 'PV capex not included in this quick estimate; requires APSR approval and roof/land space.', confidence: 'low', verify: 'PV EPC quotation and APSR net-billing rules.', apply: { kind: 'override', value: { key: 'electricityPrice', value: b.inputs.electricityPrice * 0.6 + lc * 0.4 } } });
    }
  }
  // 5. Financing structure
  const dAlt = b.inputs.debtFraction < 0.6 ? 0.6 : 0.4;
  const s5 = { ...spec, financing: { ...spec.financing, debtFraction: dAlt } };
  const r5 = runModel(buildInputs(s5).inputs, { computeMsp: false });
  if (r5.kpis.npv - npv0 > Math.abs(npv0) * 0.03 + 1000 && (r5.kpis.minDscr ?? 9) >= 1.2) {
    recs.push({ title: `Adjust gearing to ${(dAlt * 100).toFixed(0)}% debt`, change: `Debt share ${(b.inputs.debtFraction * 100).toFixed(0)}% → ${(dAlt * 100).toFixed(0)}%.`, why: 'Changes the WACC used for discounting (debt is cheaper after tax than equity).', npvGain: r5.kpis.npv - npv0, benefit: 'Lower cost of capital', risks: `Min DSCR ${r5.kpis.minDscr?.toFixed(2) ?? 'n/a'}; higher financial risk.`, confidence: 'medium', verify: 'Bank term sheet (Oman Development Bank, commercial banks).', apply: { kind: 'financing', value: dAlt } });
  }
  // 6. Price position
  if (npv0 < 0 && base.kpis.msp !== null) {
    recs.push({ title: 'Secure a higher-value product or offtake', change: `Target a selling price ≥ MSP (${base.kpis.msp.toFixed(2)} OMR/${b.inputs.unit}).`, why: 'The project is not viable at the assumed price.', npvGain: null, benefit: 'Turns NPV positive', risks: 'Market acceptance', confidence: 'medium', verify: 'Offtake letters of intent.' });
  }
  return recs.sort((a, c) => (c.npvGain ?? -Infinity) - (a.npvGain ?? -Infinity));
}

function fmtQ(v: number) {
  return v >= 1e6 ? `${(v / 1e6).toFixed(2)} M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)} k` : v.toFixed(0);
}

// ---------------------------------------------------------------- one-shot full analysis
export interface FullAnalysis {
  built: ReturnType<typeof buildInputs>;
  result: ModelResult;
  scen: ReturnType<typeof scenarios>;
  tor: ReturnType<typeof tornado>;
  mc: ReturnType<typeof monteCarlo>;
  decision: Decision;
}

export function analyse(spec: ProjectSpec, mcRuns = 600): FullAnalysis {
  const built = buildInputs(spec);
  const result = runModel(built.inputs);
  const scen = scenarios(built.inputs);
  const tor = tornado(built.inputs);
  const mc = monteCarlo(built.inputs, mcRuns);
  const pess = scen.find((s) => s.def.key === 'pessimistic')!.result.kpis.npv;
  const opt = scen.find((s) => s.def.key === 'optimistic')!.result.kpis.npv;
  const decision = decide(result, built.prov, mc.probPositive, pess, opt);
  return { built, result, scen, tor, mc, decision };
}

export { applyChanges, SCENARIOS };
