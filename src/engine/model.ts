import { bisect, discountFactors, irr, loanSchedule, npv, paybackFromStart, sum } from './finance';
import type { CapexBreakdown, Kpis, ModelInputs, ModelResult, OpexBreakdown, YearRow } from './types';

/**
 * Deterministic techno-economic model.
 *
 * Conventions (shown in the app's "Methodology" panels):
 *  - End-of-year cash flows, t = 0 is the first construction year. Operation starts at t = constructionYears.
 *  - Nominal analysis: prices escalate at priceEscalation, costs at costEscalation, from t = 0.
 *  - Depreciation is a non-cash expense: it reduces taxable income but is added back in cash flow.
 *  - Project (unlevered) free cash flow: EBITDA − tax on EBIT − CAPEX − ΔWC ± recoverable-VAT timing + salvage.
 *  - Equity cash flow adds debt draws, deducts interest and principal, and uses tax on EBT (interest tax shield).
 *  - Customs and non-recoverable VAT are capitalised once (no double counting); recoverable VAT is a timing item only.
 *  - Output VAT is never counted as revenue.
 */

export function capexBreakdown(i: ModelInputs): CapexBreakdown {
  const E = i.equipmentCost;
  const f = i.factors;
  const customs = i.customsExempt ? 0 : E * i.importedEquipmentShare * i.customsRate;
  const directParts = [
    { key: 'equipment', label: 'Purchased equipment (delivered)', amount: E, basis: 'E' },
    { key: 'customs', label: 'Customs duty on imported equipment', amount: customs, basis: `${(i.customsRate * 100).toFixed(1)}% × imported share ${(i.importedEquipmentShare * 100).toFixed(0)}% × E${i.customsExempt ? ' (exempt)' : ''}` },
    { key: 'installation', label: 'Equipment installation', amount: f.installation * E, basis: `${f.installation} × E` },
    { key: 'instrumentation', label: 'Instrumentation & control', amount: f.instrumentation * E, basis: `${f.instrumentation} × E` },
    { key: 'piping', label: 'Piping', amount: f.piping * E, basis: `${f.piping} × E` },
    { key: 'electrical', label: 'Electrical systems', amount: f.electrical * E, basis: `${f.electrical} × E` },
    { key: 'buildings', label: 'Buildings (incl. services)', amount: f.buildings * E, basis: `${f.buildings} × E` },
    { key: 'yard', label: 'Yard improvements & infrastructure', amount: f.yard * E, basis: `${f.yard} × E` },
    { key: 'service', label: 'Service facilities & utilities', amount: f.serviceFacilities * E, basis: `${f.serviceFacilities} × E` },
  ];
  const direct = sum(directParts.map((p) => p.amount));
  const indirectParts = [
    { key: 'engineering', label: 'Engineering & supervision', amount: f.engineering * E, basis: `${f.engineering} × E` },
    { key: 'construction', label: 'Construction expenses', amount: f.construction * E, basis: `${f.construction} × E` },
    { key: 'legal', label: 'Legal & permitting', amount: f.legal * E, basis: `${f.legal} × E` },
    { key: 'contractor', label: "Contractor's fee", amount: f.contractorFee * E, basis: `${f.contractorFee} × E` },
  ];
  const indirect = sum(indirectParts.map((p) => p.amount));
  const contingency = f.contingency * E;
  const other = sum(i.otherCapex.map((o) => o.amount));
  const fci = direct + indirect + contingency + other + i.sitePrep + i.landPurchase;
  const vatBase = fci - i.landPurchase - customs;
  const nonRecoverableVat = i.vatMode === 'nonRecoverable' ? vatBase * i.vatRate : 0;
  const startup = i.startupPct * fci;
  const workingCapital = i.workingCapitalPct * fci;
  const tci = fci + nonRecoverableVat + startup + workingCapital;

  // Split the depreciable base between buildings (straight-line) and machinery (declining-balance pool),
  // allocating indirect costs, contingency and capitalised VAT pro-rata to direct cost.
  const depreciable = fci - i.landPurchase + nonRecoverableVat + startup;
  const bldDirect = f.buildings * E + f.yard * E + i.sitePrep;
  const share = i.buildingShareOfDepreciable ?? (direct + i.sitePrep > 0 ? bldDirect / (direct + other + i.sitePrep) : 0);
  const depreciableBuildings = depreciable * share;
  const depreciableMachinery = depreciable - depreciableBuildings;

  const lines = [
    ...directParts,
    ...indirectParts,
    { key: 'contingency', label: 'Contingency', amount: contingency, basis: `${f.contingency} × E` },
    ...i.otherCapex.map((o, k) => ({ key: `other${k}`, label: o.label, amount: o.amount, basis: 'Specified' })),
    { key: 'siteprep', label: 'Site preparation', amount: i.sitePrep, basis: 'Specified' },
    { key: 'land', label: 'Land purchase / premium', amount: i.landPurchase, basis: 'Specified (0 if leased)' },
    { key: 'vat', label: 'Non-recoverable VAT (capitalised)', amount: nonRecoverableVat, basis: i.vatMode === 'nonRecoverable' ? `${i.vatRate * 100}% × VAT-able FCI` : `0 (${i.vatMode})` },
    { key: 'startup', label: 'Start-up & commissioning', amount: startup, basis: `${i.startupPct} × FCI` },
    { key: 'wc', label: 'Working capital', amount: workingCapital, basis: `${i.workingCapitalPct} × FCI` },
  ];
  return { lines, equipment: E, customsOnEquipment: customs, direct, indirect, contingency, fci, nonRecoverableVat, startup, workingCapital, land: i.landPurchase, tci, depreciableBuildings, depreciableMachinery };
}

/** Social Protection Fund contributions for Omanis are charged on salary up to OMR 3,000 a month (ISSA country profile). */
export const SOCIAL_CEILING_OMR = 3000;

/** Annual employer cost of one staff line: salary + employer social insurance (+ expatriate overhead). */
export function staffCost(l: { count: number; monthlySalary: number; omani: boolean }, i: Pick<ModelInputs, 'socialOmani' | 'socialExpat' | 'expatOverhead'>): number {
  const extra = l.omani ? i.socialOmani * Math.min(l.monthlySalary, SOCIAL_CEILING_OMR) : (i.socialExpat + i.expatOverhead) * l.monthlySalary;
  return l.count * 12 * (l.monthlySalary + extra);
}

export function labourAnnual(i: ModelInputs, only?: 'omani' | 'expat'): number {
  return sum(i.labour.filter((l) => !only || (only === 'omani') === l.omani).map((l) => staffCost(l, i)));
}

export function opexBreakdown(i: ModelInputs, fci: number): OpexBreakdown {
  const vatUp = i.vatMode === 'nonRecoverable' ? 1 + i.vatRate : 1;
  const customsOn = (share = 0) => (i.customsExempt ? 0 : share * i.customsRate);
  // Output is market-limited: the plant only produces what can be sold (salesFraction of available capacity).
  const prod = i.capacity * i.utilisation * i.salesFraction;
  const variable: OpexBreakdown['variable'] = [];
  for (const rm of i.rawMaterials) {
    const per = rm.qtyPerUnit * rm.price * (1 + customsOn(rm.importedShare)) * vatUp;
    variable.push({ key: `rm:${rm.name}`, label: `${rm.name} (${rm.qtyPerUnit} ${rm.unit}/${i.unit})`, perUnit: per, annual: per * prod });
  }
  const usd = 1 / 0.3845; // USD per OMR at the Central Bank of Oman peg (fixed since 1986); gas is priced in USD/MMBtu
  const gasName = i.gasSupply === 'lpg' ? 'LPG (Omani market)' : i.gasSupply === 'lpg_export' ? 'LPG (export parity)' : i.gasSupply === 'lng' ? 'Natural gas – imported LNG' : i.gasSupply === 'diesel' ? 'Diesel instead of gas (no gas network)' : 'Natural gas – pipeline';
  const util = [
    { key: 'gas', label: `${gasName} feed & fuel (${i.gasMMBtuPerUnit} MMBtu/${i.unit} @ USD ${i.gasPriceUsd.toFixed(2)}/MMBtu)`, perUnit: (i.gasMMBtuPerUnit * i.gasPriceUsd * vatUp) / usd },
    { key: 'electricity', label: `Electricity (${i.electricityKwhPerUnit} kWh/${i.unit})`, perUnit: i.electricityKwhPerUnit * i.electricityPrice * vatUp },
    { key: 'water', label: `Water (${i.waterM3PerUnit} m³/${i.unit})`, perUnit: i.waterM3PerUnit * i.waterPrice * vatUp },
    { key: 'fuel', label: `Fuel (${i.fuelLPerUnit} L/${i.unit})`, perUnit: i.fuelLPerUnit * i.fuelPrice * vatUp },
    { key: 'consumables', label: 'Consumables & chemicals', perUnit: i.consumablesPerUnit * vatUp },
    { key: 'packaging', label: 'Packaging', perUnit: i.packagingPerUnit * vatUp },
    { key: 'transport', label: `Product transport (${i.transportKmToMarket} km)`, perUnit: i.transportTonnesPerUnit * i.transportKmToMarket * i.freightRate * vatUp },
    { key: 'othervar', label: 'Other variable costs', perUnit: i.otherVariablePerUnit * vatUp },
  ];
  for (const u of util) variable.push({ ...u, annual: u.perUnit * prod });
  const marketing = i.marketingPctRevenue * prod * i.price;
  variable.push({ key: 'marketing', label: 'Selling & distribution (% of revenue)', perUnit: prod > 0 ? marketing / prod : 0, annual: marketing });

  const labour = labourAnnual(i);
  const fixed = [
    { key: 'labour', label: 'Salaries incl. social insurance & expat overhead', annual: labour },
    { key: 'maintenance', label: `Maintenance (${(i.maintenancePct * 100).toFixed(1)}% of FCI)`, annual: i.maintenancePct * fci * vatUp },
    { key: 'insurance', label: `Insurance (${(i.insurancePct * 100).toFixed(1)}% of FCI)`, annual: i.insurancePct * fci },
    { key: 'rent', label: `Land rent (${i.landArea.toLocaleString()} m² × ${i.landRentPerM2} OMR/m²)`, annual: i.landArea * i.landRentPerM2 * vatUp },
    { key: 'admin', label: `Plant overhead & administration (${(i.adminPctOfLabour * 100).toFixed(0)}% of labour)`, annual: i.adminPctOfLabour * labour },
    { key: 'licences', label: 'Licences, permits & government fees', annual: i.licencesAnnual },
    { key: 'otherfixed', label: 'Other fixed costs', annual: i.otherFixedAnnual * vatUp },
  ];
  const byProductCredit = sum(i.byProducts.map((b) => b.qtyPerUnit * b.price)) * prod;
  return {
    variable,
    fixed,
    variableAnnual: sum(variable.map((v) => v.annual)),
    fixedAnnual: sum(fixed.map((v) => v.annual)),
    labourAnnual: labour,
    omaniLabourWithOverhead: labourAnnual(i, 'omani') * (1 + i.adminPctOfLabour),
    byProductCredit,
  };
}

/** Corporate tax with exemption (holiday) years and loss carry-forward. */
export function computeTax(
  incomeByOpYear: number[],
  rate: number,
  holidayYears: number,
  carryYears: number,
): { tax: number[]; taxable: number[]; expired: number[] } {
  const tax: number[] = [];
  const taxable: number[] = [];
  const expired: number[] = [];
  // Loss pool entries: amount and expiry op-year index (Infinity for losses in first 5 years of an exemption period).
  const pool: { amt: number; expires: number }[] = [];
  incomeByOpYear.forEach((inc, k) => {
    // drop expired losses
    let exp = 0;
    for (let j = pool.length - 1; j >= 0; j--)
      if (pool[j].expires < k || pool[j].amt <= 1e-9) {
        if (pool[j].expires < k) exp += pool[j].amt;
        pool.splice(j, 1);
      }
    expired.push(exp);
    const inHoliday = k < holidayYears;
    if (inc < 0) {
      const indefinite = holidayYears > 0 && k < Math.min(5, holidayYears);
      pool.push({ amt: -inc, expires: indefinite ? Infinity : k + carryYears });
      tax.push(0);
      taxable.push(0);
      return;
    }
    if (inHoliday) {
      tax.push(0);
      taxable.push(0);
      return;
    }
    let ti = inc;
    pool.sort((a, b) => a.expires - b.expires); // use oldest first
    for (const p of pool) {
      if (ti <= 0) break;
      const use = Math.min(p.amt, ti);
      p.amt -= use;
      ti -= use;
    }
    taxable.push(ti);
    tax.push(ti * rate);
  });
  return { tax, taxable, expired };
}

export function wacc(i: ModelInputs): number {
  const d = Math.min(Math.max(i.debtFraction, 0), 1);
  return d * i.interestRate * (1 - i.citRate) + (1 - d) * i.costOfEquity;
}

interface Core {
  capex: CapexBreakdown;
  opex: OpexBreakdown;
  rows: YearRow[];
  discountRate: number;
  wacc: number;
}

export function runCore(i: ModelInputs): Core {
  const C = Math.max(1, Math.round(i.constructionYears));
  const L = Math.max(1, Math.round(i.lifetime));
  const T = C + L;
  const capex = capexBreakdown(i);
  const opex = opexBreakdown(i, capex.fci);
  const dr = i.discountRateOverride ?? wacc(i);
  const w = wacc(i);

  // CAPEX phasing (FCI + capitalised VAT); start-up spent in the last construction year.
  const phasing = normalise(i.capexPhasing, C);
  const capexSpend = Array(T).fill(0);
  for (let t = 0; t < C; t++) capexSpend[t] = (capex.fci + capex.nonRecoverableVat) * phasing[t];
  capexSpend[C - 1] += capex.startup;

  // Recoverable VAT timing: paid with the spend, refunded the following year.
  const vatTiming = Array(T).fill(0);
  if (i.vatMode === 'recoverable') {
    const vatable = capex.fci - capex.land - capex.customsOnEquipment + capex.startup;
    const tot = capex.fci + capex.startup;
    for (let t = 0; t < C; t++) {
      const v = (capexSpend[t] / (tot || 1)) * vatable * i.vatRate;
      vatTiming[t] -= v;
      if (t + 1 < T) vatTiming[t + 1] += v;
    }
  }

  // Unit economics at base-year prices
  const prodSS = i.capacity * i.utilisation * i.salesFraction;
  const varPerUnit = prodSS > 0 ? (opex.variableAnnual - opex.variable.find((v) => v.key === 'marketing')!.annual) / prodSS : 0;
  const byPerUnit = sum(i.byProducts.map((b) => b.qtyPerUnit * b.price));

  // Depreciation schedule (operation years), with balancing adjustment in the final year.
  const dep = Array(T).fill(0);
  let nbvB = capex.depreciableBuildings;
  let nbvM = capex.depreciableMachinery;
  const salvage = i.salvagePct * (capex.depreciableBuildings + capex.depreciableMachinery);
  for (let k = 0; k < L; k++) {
    const t = C + k;
    const dB = Math.min(nbvB, capex.depreciableBuildings * i.depBuildingRate);
    const dM = nbvM * i.depMachineryRate;
    nbvB -= dB;
    nbvM -= dM;
    dep[t] = dB + dM;
    if (k === L - 1) {
      dep[t] += nbvB + nbvM - salvage; // balancing allowance (+) or charge (−)
      nbvB = 0;
      nbvM = 0;
    }
  }

  // Loan
  const debtDraws = capexSpend.map((c) => c * i.debtFraction);
  const loan = loanSchedule(debtDraws, i.interestRate, C, i.graceYears, Math.max(1, i.loanTenor), T);

  // Operating rows
  const rows: YearRow[] = [];
  const ebitByOp: number[] = [];
  const ebtByOp: number[] = [];
  const pre: Partial<YearRow>[] = [];
  let prevWC = 0;
  for (let t = 0; t < T; t++) {
    const op = t >= C;
    const k = t - C;
    const utilisation = op ? i.utilisation * (k < i.rampUp.length ? i.rampUp[k] : 1) * i.salesFraction : 0;
    const production = i.capacity * utilisation;
    const sales = production;
    const pf = Math.pow(1 + i.priceEscalation, t);
    const cf = Math.pow(1 + i.costEscalation, t);
    const revenue = sales * i.price * pf;
    const byProductRevenue = production * byPerUnit * pf;
    const variableCost = op ? production * varPerUnit * cf + i.marketingPctRevenue * revenue : 0;
    // Omani salaries (and the overhead charged on them) escalate with the mandatory annual increment;
    // all other fixed costs, including expatriate salaries, with general cost escalation.
    const lf = Math.pow(1 + i.labourEscalation, t);
    const fixedCost = op ? (opex.fixedAnnual - opex.omaniLabourWithOverhead) * cf + opex.omaniLabourWithOverhead * lf : 0;
    const opexT = variableCost + fixedCost;
    const ebitda = revenue + byProductRevenue - opexT;
    const ebit = ebitda - dep[t];
    const interestPL = op ? loan.interest[t] : 0;
    const ebt = ebit - interestPL;
    // Working capital tracks the operating level (full WC at steady state), recovered at end.
    const wcLevel = op && k < L - 1 ? capex.workingCapital * Math.min(1, utilisation / (i.utilisation * i.salesFraction || 1)) * cf : 0;
    const dWC = op ? wcLevel - prevWC : 0;
    prevWC = wcLevel;
    if (op) {
      ebitByOp.push(ebit);
      ebtByOp.push(ebt);
    }
    pre.push({ t, year: i.baseYear + t, phase: op ? 'operation' : 'construction', utilisation, production, sales, revenue, byProductRevenue, variableCost, fixedCost, opex: opexT, ebitda, depreciation: dep[t], ebit, interest: loan.interest[t], ebt, workingCapitalChange: dWC });
  }
  const taxUnlev = computeTax(ebitByOp, i.citRate, i.taxHolidayYears, i.lossCarryForwardYears);
  const taxLev = computeTax(ebtByOp, i.citRate, i.taxHolidayYears, i.lossCarryForwardYears);

  let cum = 0;
  let cumD = 0;
  const df = discountFactors(dr, T);
  for (let t = 0; t < T; t++) {
    const p = pre[t] as YearRow;
    const op = t >= C;
    const k = t - C;
    const tu = op ? taxUnlev.tax[k] : 0;
    const tl = op ? taxLev.tax[k] : 0;
    const salv = t === T - 1 ? salvage : 0;
    const fcff = p.ebitda - tu - capexSpend[t] - p.workingCapitalChange + vatTiming[t] + salv;
    const fcfe = fcff + (tu - tl) + loan.drawdown[t] - loan.interest[t] - loan.principal[t];
    cum += fcff;
    cumD += fcff * df[t];
    const debtService = op ? loan.interest[t] + loan.principal[t] : 0;
    // CFADS before working-capital movements (initial WC build-up is funded at financial close).
    const cfads = p.ebitda - tl;
    rows.push({
      ...p,
      interest: op ? loan.interest[t] : loan.interest[t],
      taxableIncome: op ? taxLev.taxable[k] : 0,
      tax: tl,
      netProfit: op ? p.ebt - tl : 0,
      capex: capexSpend[t],
      vatTiming: vatTiming[t],
      salvage: salv,
      fcffUnlevered: fcff,
      lossesExpiredUnlevered: op ? taxUnlev.expired[k] : 0,
      loanDraw: loan.drawdown[t],
      principal: loan.principal[t],
      fcfe,
      cumulativeFcff: cum,
      discountedFcff: fcff * df[t],
      cumulativeDiscountedFcff: cumD,
      debtService,
      dscr: debtService > 1e-6 ? cfads / debtService : null,
    });
  }
  return { capex, opex, rows, discountRate: dr, wacc: w };
}

function normalise(ph: number[], C: number): number[] {
  const a = Array.from({ length: C }, (_, t) => (ph[t] ?? 0));
  const s = sum(a);
  if (s <= 0) return Array(C).fill(1 / C);
  return a.map((v) => v / s);
}

export function projectNpv(i: ModelInputs): number {
  const c = runCore(i);
  return npv(c.discountRate, c.rows.map((r) => r.fcffUnlevered));
}

export function runModel(i: ModelInputs, opts: { computeMsp?: boolean } = {}): ModelResult {
  const warnings: string[] = [];
  const core = runCore(i);
  const { capex, opex, rows } = core;
  const C = Math.max(1, Math.round(i.constructionYears));
  const L = Math.max(1, Math.round(i.lifetime));
  const fcff = rows.map((r) => r.fcffUnlevered);
  const fcfe = rows.map((r) => r.fcfe);
  const NPV = npv(core.discountRate, fcff);
  const IRR = irr(fcff);
  const eNPV = npv(i.costOfEquity, fcfe);
  const eIRR = irr(fcfe);

  const ssIdx = Math.min(C + i.rampUp.length, C + L - 1);
  const ss = rows[ssIdx];
  const opRows = rows.filter((r) => r.phase === 'operation');
  const avgNet = sum(opRows.map((r) => r.netProfit)) / opRows.length;
  const pbs = paybackFromStart(fcff);
  const pbd = paybackFromStart(rows.map((r) => r.discountedFcff));

  // Break-even analysis at steady state, base-year prices.
  const mk = opex.variable.find((v) => v.key === 'marketing')!;
  const prodSS = i.capacity * i.utilisation * i.salesFraction;
  const varPerUnit = prodSS > 0 ? (opex.variableAnnual - mk.annual) / prodSS : 0;
  const byPer = sum(i.byProducts.map((b) => b.qtyPerUnit * b.price));
  const avgDep = sum(opRows.slice(0, -1).map((r) => r.depreciation)) / Math.max(1, opRows.length - 1);
  const avgInt = sum(opRows.map((r) => r.interest)) / opRows.length;
  const fixedTot = opex.fixedAnnual + avgDep + avgInt;
  const contribution = i.price * (1 - i.marketingPctRevenue) + byPer - varPerUnit;
  const beUtil = contribution > 0 ? fixedTot / (i.capacity * contribution) : null;
  const bePrice = prodSS > 0 ? (fixedTot + varPerUnit * prodSS - byPer * prodSS) / (prodSS * (1 - i.marketingPctRevenue)) : 0;
  const unitCost = prodSS > 0 ? (opex.variableAnnual + opex.fixedAnnual + avgDep - opex.byProductCredit) / prodSS : 0;
  const cashUnitCost = prodSS > 0 ? (opex.variableAnnual + opex.fixedAnnual - opex.byProductCredit) / prodSS : 0;

  let msp: number | null = null;
  if (opts.computeMsp !== false) {
    const f = (p: number) => projectNpv({ ...i, price: p });
    const hi = Math.max(i.price, bePrice, 1) * 20;
    msp = bisect(f, 0, hi, Math.max(1e-6, i.price * 1e-7));
  }

  const pvInvest = sum(rows.map((r, t) => (r.capex + Math.max(0, r.workingCapitalChange)) / Math.pow(1 + core.discountRate, t)));
  const dscrs = rows.filter((r) => r.dscr !== null && r.phase === 'operation').map((r) => r.dscr as number);

  const revSS = ss.revenue + ss.byProductRevenue;
  const cogs = ss.variableCost + (opex.fixed.filter((f) => ['labour', 'maintenance', 'rent'].includes(f.key)).reduce((s, f) => s + f.annual, 0) * Math.pow(1 + i.costEscalation, ss.t));

  const kpis: Kpis = {
    tci: capex.tci,
    fci: capex.fci,
    fixedOpex: opex.fixedAnnual,
    variableOpex: opex.variableAnnual,
    revenue: ss.revenue + ss.byProductRevenue,
    netProfit: ss.netProfit,
    avgNetProfit: avgNet,
    unitCost,
    cashUnitCost,
    msp,
    npv: NPV,
    irr: IRR,
    equityNpv: eNPV,
    equityIrr: eIRR,
    roi: capex.tci > 0 ? avgNet / capex.tci : 0,
    paybackSimple: pbs === null ? null : Math.max(0, pbs - (C - 1)),
    paybackDiscounted: pbd === null ? null : Math.max(0, pbd - (C - 1)),
    breakEvenUtilisation: beUtil,
    breakEvenUnits: beUtil === null ? null : beUtil * i.capacity,
    breakEvenPrice: bePrice,
    breakEvenRevenue: beUtil === null ? null : beUtil * i.capacity * i.price,
    profitabilityIndex: pvInvest > 0 ? 1 + NPV / pvInvest : 0,
    minDscr: dscrs.length ? Math.min(...dscrs) : null,
    avgDscr: dscrs.length ? sum(dscrs) / dscrs.length : null,
    wacc: core.wacc,
    discountRate: core.discountRate,
    grossMargin: revSS > 0 ? (revSS - cogs) / revSS : 0,
    netMargin: revSS > 0 ? ss.netProfit / revSS : 0,
    ebitda: ss.ebitda,
  };

  if (i.salesFraction < 0.999) warnings.push(`Market constraint: only ${(i.salesFraction * 100).toFixed(0)}% of available capacity is assumed saleable, so output is limited to that level.`);
  if (ss.ebitda < 0) warnings.push('Steady-state EBITDA is negative: operating costs exceed revenue before any capital recovery.');
  if (beUtil !== null && beUtil > 1) warnings.push('Break-even utilisation exceeds 100% of capacity.');
  if (IRR === null) warnings.push('IRR is undefined (cash flows never turn positive or have no sign change).');
  if (kpis.minDscr !== null && kpis.minDscr < 1.2) warnings.push(`Minimum DSCR ${kpis.minDscr.toFixed(2)} is below the 1.20–1.30 typically required by lenders.`);
  return { inputs: i, capex, opex, rows, kpis, warnings };
}
