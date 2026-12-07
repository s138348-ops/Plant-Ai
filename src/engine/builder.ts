// Turns the customer's minimal inputs + database + archetype + AI estimates + user overrides
// into a fully specified, provenance-tagged ModelInputs object for the deterministic engine.
import { dp, location as getLocation, provOf, val, type Location } from '../data/db';
import { FACTOR_PRESETS, findTemplate, type Template } from '../data/templates';
import { capexBreakdown, labourAnnual } from './model';
import { crf } from './finance';
import type { LabourLine, ModelInputs, Provenance } from './types';
import { gasPriceFor, ncvGJperT, type GasSupply } from './gas';

export interface ValueOverride {
  value: number;
  note?: string;
  confidence?: 'high' | 'medium' | 'low';
  sources?: string[];
  by: 'user' | 'ai';
  at: string;
}

export interface ProjectSpec {
  id: string;
  name: string;
  idea: string;
  description?: string;
  templateId: string;
  customTemplate?: Template; // AI-generated archetype for new categories
  capacity: number | null; // null → recommended
  locationId: string | null; // null → recommended
  budget: number | null;
  choices: { capacity: boolean; location: boolean; investment: boolean; technology: boolean; price: boolean; rest: boolean };
  overrides: Record<string, ValueOverride>;
  incentives: { optionalEstateHoliday: boolean; industrialCustomsExemption: boolean; conservative: boolean };
  financing: { debtFraction: number | null; tenor: number | null; grace: number | null };
  lifetime: number | null;
  createdAt: string;
  updatedAt: string;
  dbVersion: string;
  aiLog: { at: string; task: string; summary: string }[];
  notes?: string;
  labourEdit?: LabourLine[]; // customer-defined workforce (replaces the archetype staffing when set)
  pfdEdit?: { nodes: { id: string; label: string; symbol: string; x: number; y: number }[]; edges: { id: string; from: string; to: string; label?: string; kind?: string }[] };
  layoutEdit?: Record<string, { x: number; y: number }>;
  gasSupply?: GasSupply; // natural gas supply route (pipeline default)
  equipmentEdit?: EquipmentItem[]; // customer-itemised equipment list (replaces the scaled estimate of E when set)
}

/** One line of the customer's equipment list (delivered cost, OMR, ex-VAT). */
export interface EquipmentItem { name: string; qty: number; unitCost: number; imported: boolean; basis?: string }

export const equipmentTotal = (items: EquipmentItem[]) => items.reduce((s, x) => s + Math.max(0, x.qty) * Math.max(0, x.unitCost), 0);

/** Starting list: the archetype's main equipment, with the scaled estimate split equally – a placeholder to replace with quotations. */
export function suggestedEquipment(names: string[], estimate: number, importedShare: number): EquipmentItem[] {
  const list = names.length ? names : ['Main equipment package'];
  const each = Math.round(estimate / list.length);
  return list.map((name) => ({ name, qty: 1, unitCost: each, imported: importedShare >= 0.5, basis: 'Equal split of the scaled estimate – replace with a quotation' }));
}

export function newSpec(partial: Partial<ProjectSpec> & { idea: string; templateId: string }): ProjectSpec {
  const now = new Date().toISOString();
  return {
    id: partial.id ?? `p_${Math.random().toString(36).slice(2, 10)}`,
    name: partial.name ?? partial.idea.slice(0, 60),
    idea: partial.idea,
    description: partial.description,
    templateId: partial.templateId,
    customTemplate: partial.customTemplate,
    capacity: partial.capacity ?? null,
    locationId: partial.locationId ?? null,
    budget: partial.budget ?? null,
    choices: partial.choices ?? { capacity: true, location: true, investment: true, technology: true, price: true, rest: true },
    overrides: partial.overrides ?? {},
    incentives: partial.incentives ?? { optionalEstateHoliday: false, industrialCustomsExemption: false, conservative: false },
    financing: partial.financing ?? { debtFraction: null, tenor: null, grace: null },
    lifetime: partial.lifetime ?? null,
    createdAt: partial.createdAt ?? now,
    updatedAt: now,
    dbVersion: partial.dbVersion ?? '',
    aiLog: partial.aiLog ?? [],
    notes: partial.notes,
  };
}

export function templateOf(spec: ProjectSpec): Template {
  if (spec.customTemplate) return spec.customTemplate;
  const t = findTemplate(spec.templateId);
  if (!t) throw new Error(`Unknown template ${spec.templateId}`);
  return t;
}

const est = (note: string, confidence: 'high' | 'medium' | 'low' = 'low'): Provenance => ({ cls: 'estimate', sources: ['eng_estimate'], confidence, note });
const ref = (note: string, sources: string[], confidence: 'high' | 'medium' | 'low' = 'medium'): Provenance => ({ cls: 'reference', sources, confidence, note });

export interface Built {
  inputs: ModelInputs;
  prov: Record<string, Provenance>;
  template: Template;
  location: Location;
  notes: string[]; // rules applied / eligibility conditions
  derived: { mwp?: number; pvLcoeOmrPerKwh?: number; annualKwh: number; employees: number; recommendedCapacity: boolean };
}

/** Levelised cost of PV electricity at a location (OMR/kWh) using the database values. */
export function pvLcoe(loc: Location, discount = 0.08, life = 25): number {
  const fx = val('fx.usd_omr');
  const capex = val('pv.capex') * fx; // OMR/kW
  const om = val('pv.om') * fx; // OMR/kW/yr
  return (capex * crf(discount, life) + om) / loc.pvYield;
}

function landRentFor(loc: Location, cls: Template['landClass']): { value: number; prov: Provenance } {
  if (cls === 'commercial') return { value: val('land.commercial_muscat'), prov: provOf('land.commercial_muscat') };
  if (cls === 'agri') return { value: val('land.agri_est'), prov: provOf('land.agri_est') };
  if (cls === 'clean' && !loc.landRent.byClass?.clean) return { value: val('land.renewable_est'), prov: provOf('land.renewable_est') };
  const id = loc.landRent.byClass?.[cls] ?? loc.landRent.dp;
  return { value: val(id), prov: provOf(id) };
}

export function scaleCount(n: number, ratio: number, exp: number): number {
  return Math.max(1, Math.round(n * Math.pow(ratio, exp)));
}

export function buildInputs(spec: ProjectSpec, locationOverride?: string): Built {
  const t = templateOf(spec);
  const prov: Record<string, Provenance> = {};
  const notes: string[] = [];
  const locId = locationOverride ?? spec.locationId ?? t.preferredLocations[0] ?? 'rusayl';
  const loc = getLocation(locId);
  const fx = val('fx.usd_omr');

  // ---- Capacity
  let capacity = spec.capacity ?? t.capacityRef;
  let mwp: number | undefined;
  let recommendedCapacity = spec.capacity === null;
  if (t.kind === 'energy' && t.pvMWpRef) {
    // Energy archetype: MWp is the design variable; annual MWh depends on the location's PV yield.
    mwp = spec.capacity !== null ? spec.capacity / loc.pvYield : t.pvMWpRef;
    capacity = mwp * loc.pvYield;
    prov.capacity = { cls: 'reference', sources: loc.sources.length ? ['marzouk2021', 'opwp_solar2012'] : ['marzouk2021'], confidence: 'medium', note: `${mwp.toFixed(1)} MWp × ${loc.pvYield} kWh/kWp/yr (${loc.pvYieldMethod})` };
  } else {
    prov.capacity = spec.capacity !== null ? { cls: 'user', sources: [], confidence: 'high', note: 'Customer-specified capacity' } : est(`Recommended starting capacity for ${t.name} (typical economic scale); adjust to market demand.`, 'medium');
  }
  if (spec.capacity === null && spec.budget && t.kind !== 'energy') {
    // Size the plant so that TCI ≈ budget, using the archetype's cost-scaling exponent.
    const trial = buildInputs({ ...spec, budget: null, capacity: t.capacityRef }, locId);
    const tciRef = capexBreakdown(trial.inputs).tci;
    const ratio = Math.pow(spec.budget / tciRef, 1 / t.scaleExponent);
    capacity = Math.min(t.capacityRange[1], Math.max(t.capacityRange[0], t.capacityRef * ratio));
    prov.capacity = est(`Sized to the stated budget (OMR ${spec.budget.toLocaleString()}) using the six-tenths-type scaling exponent ${t.scaleExponent}.`, 'medium');
    recommendedCapacity = true;
  }
  const ratio = t.kind === 'energy' && mwp && t.pvMWpRef ? mwp / t.pvMWpRef : capacity / t.capacityRef;

  // ---- CAPEX
  const preset = FACTOR_PRESETS[t.factorPreset];
  const { label: _l, ...factors } = preset;
  // Above the largest single train built in practice, the plant is N identical parallel trains:
  // E = N^0.95 × E_ref × ((Q/N)/Q_ref)^n  (duplicated units scale almost linearly – Garrett 1989; Peters et al. 2003).
  const trains = t.maxTrainCapacity && t.kind !== 'energy' ? Math.max(1, Math.ceil(capacity / t.maxTrainCapacity - 1e-9)) : 1;
  const equipmentCost = trains > 1
    ? Math.pow(trains, 0.95) * t.equipmentCostRef * Math.pow(ratio / trains, t.scaleExponent)
    : t.equipmentCostRef * Math.pow(ratio, t.scaleExponent);
  prov.equipmentCost = est(trains > 1
    ? `${t.costBasisNote} ${trains} parallel trains (largest single train ≈ ${t.maxTrainCapacity!.toLocaleString()} ${t.unit}/yr): E = ${trains}^0.95 × E_ref × ((Q/${trains})/Q_ref)^${t.scaleExponent}.`
    : `${t.costBasisNote} Scaled: E = E_ref × (Q/Q_ref)^${t.scaleExponent}.`, 'low');
  prov.factors = ref(preset.label, ['peters2003'], 'medium');
  const landArea = Math.round(t.landAreaRef * Math.pow(ratio, t.landScaleExponent));
  prov.landArea = est('Plot area from archetype reference area scaled with capacity (see Plant Layout page for the functional breakdown).', 'low');

  // ---- Utilities
  const annualKwh = t.electricityKwhPerUnit * capacity;
  let electricityPrice: number;
  if (t.electricityTariff === 'agri') {
    electricityPrice = val('elec.agri_top');
    prov.electricityPrice = provOf('elec.agri_top', 'Agriculture & fisheries tariff, top tier (>6,000 kWh/month).');
  } else if (t.electricityTariff === 'ppa') {
    electricityPrice = pvLcoe(loc);
    prov.electricityPrice = { cls: 'estimate', sources: ['irena_rpgc2024', 'marzouk2021'], confidence: 'low', note: `Captive/PPA solar electricity at this location: LCOE = (capex × CRF(8%, 25 y) + O&M) / yield = ${(electricityPrice * 1000).toFixed(1)} bz/kWh. Firming (storage/grid backup) not included.` };
  } else if (annualKwh > 100_000 || t.electricityTariff === 'crt') {
    electricityPrice = val('elec.crt');
    prov.electricityPrice = provOf('elec.crt');
    notes.push(`Annual consumption ${(annualKwh / 1000).toFixed(0)} MWh > 100 MWh: the APSR Cost Reflective Tariff applies (rates set annually; central value used).`);
  } else {
    electricityPrice = val('elec.nonres');
    prov.electricityPrice = provOf('elec.nonres');
  }
  const waterPrice = t.waterPriceOverride?.value ?? val('water.nonres');
  prov.waterPrice = t.waterPriceOverride ? { cls: t.waterPriceOverride.basis.includes('OPWP') ? 'official' : 'estimate', sources: t.waterPriceOverride.basis.includes('OPWP') ? ['opwp_bst_water_2025'] : ['eng_estimate'], confidence: 'medium', note: t.waterPriceOverride.basis } : provOf('water.nonres');
  let gasSupply: ModelInputs['gasSupply'] = spec.gasSupply ?? 'pipeline';
  const gp = gasPriceFor(spec.gasSupply ?? 'pipeline');
  let gasPriceUsd = gp.usd;
  prov.gasPriceUsd = spec.gasSupply && spec.gasSupply !== 'pipeline' ? { ...provOf(gp.dp), note: gp.basis } : provOf('gas.industrial');
  prov.gasLhv = provOf((spec.gasSupply ?? 'pipeline').startsWith('lpg') ? 'fuel.ncv_lpg' : 'fuel.ncv_natural_gas');
  if (t.gasMMBtuPerUnit > 0 && !loc.gas && (spec.gasSupply ?? 'pipeline') === 'pipeline') {
    gasSupply = 'diesel';
    const dieselPerMMBtu = val('fuel.diesel_nonsub') / 0.0366; // OMR/MMBtu (1 L diesel ≈ 0.0366 MMBtu LHV)
    gasPriceUsd = dieselPerMMBtu / fx;
    prov.gasPriceUsd = { cls: 'estimate', sources: ['observer_diesel_2026'], confidence: 'medium', note: `No gas network at ${loc.name}: heat supplied by diesel at ${val('fuel.diesel_nonsub')} OMR/L ≈ USD ${gasPriceUsd.toFixed(1)}/MMBtu equivalent.` };
    notes.push(`${loc.name} has no confirmed gas supply – fuel substitution penalty applied.`);
  }
  const fuelPrice = val('fuel.diesel_nonsub');
  prov.fuelPrice = provOf('fuel.diesel_nonsub');

  // ---- Labour
  const labour = spec.labourEdit?.length ? spec.labourEdit.map((l) => ({ ...l })) : t.labourRef.map((l) => ({ ...l, count: scaleCount(l.count, ratio, t.labourScaleExponent) }));
  const employees = labour.reduce((s, l) => s + l.count, 0);
  prov.labour = spec.labourEdit?.length
    ? { cls: 'user', sources: [], confidence: 'high', note: 'Workforce defined by the customer.' }
    : est('Staffing from archetype scaled with capacity^' + t.labourScaleExponent + '. Salaries are estimates checked against the Omani minimum wage (OMR 325/month) and the NCSI 2025 wage distribution (66.5% of private-sector Omanis below RO 600 basic).', 'low');
  const minWage = val('labour.minwage_omani');
  for (const l of labour) if (l.omani && l.count > 0 && l.monthlySalary < minWage) notes.push(`${l.role}: salary OMR ${l.monthlySalary}/month is below the Omani minimum wage of OMR ${minWage}/month.`);

  // ---- Land rent
  const lr = landRentFor(loc, t.landClass);
  prov.landRentPerM2 = lr.prov;

  // ---- Transport
  const km = t.market === 'export' ? loc.portKm : t.market === 'domestic' ? Math.max(30, loc.muscatKm) : 0;
  prov.transportKmToMarket = est(t.market === 'export' ? `Road distance to ${loc.port}` : t.market === 'domestic' ? 'Road distance to the Muscat market (main demand centre)' : 'Local market – no long-haul transport', 'low');
  prov.freightRate = provOf('freight.road');

  // ---- Revenue
  prov.price = t.priceDp ? { ...provOf(t.priceDp), note: `${t.priceKind}: ${t.priceBasis}` } : { cls: 'estimate', sources: ['eng_estimate'], confidence: 'low', note: `${t.priceKind}: ${t.priceBasis}` };
  prov.salesFraction = est('Share of production assumed saleable given market conditions (see Market page).', 'low');

  // ---- Financing
  const fciGuess = equipmentCost * 3;
  const debt = spec.financing.debtFraction ?? (fciGuess > 5_000_000 ? 0.6 : fciGuess > 300_000 ? 0.5 : 0.3);
  const interestRate = val('macro.loan_rate') + val('macro.project_loan_spread');
  prov.interestRate = { cls: 'official', sources: ['observer_lending_2026'], confidence: 'medium', note: `NCSI average loan rate ${(val('macro.loan_rate') * 100).toFixed(2)}% (Sep 2026) + project spread ${(val('macro.project_loan_spread') * 100).toFixed(1)}% (estimate).` };
  prov.debtFraction = spec.financing.debtFraction !== null ? { cls: 'user', sources: [], confidence: 'high' } : est('Typical gearing for project size (60% large, 50% medium, 30% small).', 'medium');
  const costOfEquity = val('macro.policy_rate') + val('macro.beta') * val('macro.erp_oman') + val('macro.size_premium');
  prov.costOfEquity = { cls: 'reference', sources: ['damodaran_ctryprem_2026', 'observer_cbo_repo_2026', 'eng_estimate'], confidence: 'medium', note: `CAPM: r_e = r_f ${(val('macro.policy_rate') * 100).toFixed(2)}% (CBO policy rate) + β ${val('macro.beta').toFixed(2)} × Oman ERP ${(val('macro.erp_oman') * 100).toFixed(2)}% (Damodaran, Jan 2026) + size premium ${(val('macro.size_premium') * 100).toFixed(1)}% (estimate) = ${(costOfEquity * 100).toFixed(2)}%.` };
  prov.priceEscalation = provOf('macro.escalation');
  prov.costEscalation = provOf('macro.escalation');
  prov.labourEscalation = provOf('labour.increment_omani', 'Mandatory annual increment for Omani private-sector staff: 2–5% of basic by performance rating (MR 317/2025); 3% (“good”) used.');

  const lifetime = spec.lifetime ?? t.lifetime;

  const inputs: ModelInputs = {
    productName: t.unitLong,
    unit: t.unit,
    capacity,
    operatingHours: t.operatingHours,
    utilisation: t.utilisation,
    rampUp: [...t.rampUp],
    constructionYears: t.constructionYears,
    capexPhasing: [...t.capexPhasing],
    lifetime,
    baseYear: 2027,
    equipmentCost,
    importedEquipmentShare: t.importedEquipmentShare,
    factors,
    landArea,
    landPurchase: 0,
    sitePrep: 0,
    otherCapex: [],
    startupPct: t.startupPct,
    workingCapitalPct: t.workingCapitalPct,
    salvagePct: t.salvagePct,
    rawMaterials: t.rawMaterials.map((r) => ({ name: r.name, qtyPerUnit: r.qtyPerUnit, unit: r.unit, price: r.price, importedShare: r.importedShare, prov: r.dp ? { ...provOf(r.dp), note: r.basis } : est(r.basis) })),
    electricityKwhPerUnit: t.electricityKwhPerUnit,
    electricityPrice,
    waterM3PerUnit: t.waterM3PerUnit,
    waterPrice,
    gasMMBtuPerUnit: t.gasMMBtuPerUnit,
    gasPriceUsd,
    gasSupply,
    gasLhv: ncvGJperT(gasSupply ?? 'pipeline'),
    fuelLPerUnit: t.fuelLPerUnit,
    fuelPrice,
    consumablesPerUnit: t.consumablesPerUnit,
    packagingPerUnit: t.packagingPerUnit,
    transportKmToMarket: km,
    transportTonnesPerUnit: t.transportTonnesPerUnit,
    freightRate: val('freight.road'),
    otherVariablePerUnit: 0,
    byProducts: t.byProducts.map((b) => ({ name: b.name, qtyPerUnit: b.qtyPerUnit, unit: b.unit, price: b.price, prov: est(b.basis) })),
    labour,
    socialOmani: val('ss.employer_omani'),
    socialExpat: val('ss.employer_expat'),
    expatOverhead: val('labour.expat_overhead'),
    maintenancePct: t.maintenancePct,
    insurancePct: t.insurancePct,
    landRentPerM2: lr.value,
    adminPctOfLabour: t.adminPctOfLabour,
    licencesAnnual: t.licencesAnnual,
    otherFixedAnnual: 0,
    marketingPctRevenue: t.marketingPctRevenue,
    price: t.price,
    salesFraction: t.salesFraction,
    priceEscalation: val('macro.escalation'),
    costEscalation: val('macro.escalation'),
    labourEscalation: val('labour.increment_omani'),
    citRate: val('tax.cit_standard'),
    taxHolidayYears: 0,
    lossCarryForwardYears: val('tax.loss_cf'),
    depBuildingRate: val('tax.dep_building') * (t.kind === 'commercial' || t.kind === 'service' ? 1 : 2),
    depMachineryRate: t.kind === 'commercial' || t.kind === 'service' ? val('tax.dep_heavy') : val('tax.dep_machinery'),
    customsRate: val('tax.customs'),
    customsExempt: false,
    vatRate: val('tax.vat'),
    vatMode: t.vatMode,
    debtFraction: debt,
    interestRate,
    loanTenor: spec.financing.tenor ?? (fciGuess > 5_000_000 ? 10 : 5),
    graceYears: spec.financing.grace ?? (t.constructionYears > 1 ? 1 : 0),
    costOfEquity,
    discountRateOverride: null,
    inflation: val('macro.inflation_2026p'),
  };
  prov.socialOmani = provOf('ss.employer_omani');
  prov.socialExpat = provOf('ss.employer_expat');
  prov.expatOverhead = provOf('labour.expat_overhead');
  prov.depBuildingRate = provOf('tax.dep_building', t.kind === 'commercial' || t.kind === 'service' ? 'Commercial building 4% SL' : 'Industrial buildings: 4% rate doubled to 8% (PwC).');
  prov.depMachineryRate = t.kind === 'commercial' || t.kind === 'service' ? provOf('tax.dep_heavy') : provOf('tax.dep_machinery');
  prov.customsRate = provOf('tax.customs');
  prov.vatRate = provOf('tax.vat');
  prov.lossCarryForwardYears = provOf('tax.loss_cf');
  prov.maintenancePct = ref('Maintenance as % of FCI per year (Peters et al.: 2–10%; Turton: 2–10%).', ['peters2003', 'turton2018'], 'medium');
  prov.insurancePct = ref('Insurance ≈ 0.4–1% of FCI per year (Peters et al.).', ['peters2003'], 'medium');
  prov.workingCapitalPct = ref('Working capital as fraction of FCI (Peters et al.: 10–20% for process plants; lower for capital-intensive energy assets).', ['peters2003'], 'medium');

  // ---- Tax rules engine
  if (!spec.incentives.conservative) {
    if (loc.taxHolidayYears > 0) {
      inputs.taxHolidayYears = loc.taxHolidayYears;
      prov.taxHolidayYears = provOf('tax.zone_holiday_new');
      notes.push(`${loc.name}: ${loc.taxHolidayYears}-year corporate tax exemption for new zone enterprises under RD 38/2025 (eligibility per Executive Regulation; excluded sectors: banking, insurance, telecoms, contracting, road & maritime transport). Zone websites advertise 25–30 years for legacy enterprises – not assumed.`);
      if (t.kind === 'logistics') notes.push('Logistics activity: confirm it is not classed as excluded "road transport" under RD 38/2025.');
    } else if (loc.optionalHolidayDp && spec.incentives.optionalEstateHoliday && ['process', 'food', 'water'].includes(t.kind)) {
      inputs.taxHolidayYears = val(loc.optionalHolidayDp);
      prov.taxHolidayYears = provOf(loc.optionalHolidayDp);
      notes.push(`Optional 5-year industrial-estate tax exemption applied at user request – requires Tax Authority confirmation.`);
    } else {
      prov.taxHolidayYears = { cls: 'official', sources: ['pwc_cit'], confidence: 'high', note: 'No exemption assumed for this location.' };
    }
    if (loc.customsExempt) {
      inputs.customsExempt = true;
      notes.push(`${loc.name}: imports for zone enterprises are exempt from customs duty.`);
    } else if (spec.incentives.industrialCustomsExemption && ['process', 'food', 'agri', 'water'].includes(t.kind)) {
      inputs.customsExempt = true;
      notes.push('Industrial-licence customs exemption on machinery, spare parts and raw materials applied (requires Oman Customs approval via Bayan).');
    }
    if (loc.vatZeroRated) {
      inputs.vatMode = 'zoneZeroRated';
      notes.push('Supplies to/within the free zone are zero-rated for VAT: no input-VAT cash timing on construction.');
    }
  } else {
    prov.taxHolidayYears = { cls: 'official', sources: ['pwc_cit'], confidence: 'high', note: 'Conservative mode: no incentives applied.' };
    notes.push('Conservative mode: all location incentives disabled.');
  }

  // SME 3% rate test (PwC conditions). Registered capital approximated by equity share of TCI.
  const tciEst = capexBreakdown(inputs).tci;
  // Realistic build period: large plants are not built in one year. Spend follows an S-curve
  // (engineering → procurement → construction → commissioning); the user can change the period.
  const minYears = tciEst > 150_000_000 ? 3 : tciEst > 20_000_000 ? 2 : 1;
  if (inputs.constructionYears < minYears && spec.overrides.constructionYears === undefined) {
    notes.push(`Construction period set to ${minYears} years for a total investment of about OMR ${(tciEst / 1e6).toFixed(0)} M (the ${t.constructionYears}-year archetype default is too short at this size). Spending follows an S-curve: ${sCurve(minYears).map((f) => Math.round(f * 100) + '%').join(' / ')}.`);
    inputs.constructionYears = minYears;
    inputs.capexPhasing = sCurve(minYears);
  }
  prov.constructionYears = est(`Build period ${inputs.constructionYears} year(s), spending ${inputs.capexPhasing.map((f) => Math.round(f * 100) + '%').join(' / ')} per year (S-curve: engineering and orders first, most construction in the middle, commissioning last). Typical: small plants 1 yr, mid-size 2 yr, world-scale 3–4 yr.`, 'medium');
  const revenueEst = capacity * t.utilisation * t.salesFraction * t.price;
  const equity = tciEst * (1 - inputs.debtFraction);
  if (equity <= 60000 && revenueEst <= 150000 && employees <= 25 && ['commercial', 'service', 'food', 'agri'].includes(t.kind)) {
    inputs.citRate = val('tax.cit_sme');
    prov.citRate = provOf('tax.cit_sme');
    notes.push(`Qualifies for the 3% small-company CIT rate (capital ≈ OMR ${Math.round(equity).toLocaleString()} ≤ 60,000; gross income ≈ OMR ${Math.round(revenueEst).toLocaleString()} ≤ 150,000; ${employees} employees ≤ 25). Must be an Omani establishment/LLC.`);
  } else {
    prov.citRate = provOf('tax.cit_standard');
  }
  // Sector tax regimes: petroleum sale income is taxed at 55% under the EPSA; zone holidays do not apply.
  if (t.taxRegime === 'petroleum') {
    inputs.citRate = val('tax.cit_petroleum');
    prov.citRate = provOf('tax.cit_petroleum');
    inputs.taxHolidayYears = 0;
    prov.taxHolidayYears = provOf('tax.cit_petroleum', 'Petroleum income: no free-zone or industrial-estate tax holiday.');
    notes.push('Petroleum income tax 55% applied to project profit (PwC, Deloitte). Under an EPSA the government pays this tax from its share of production and recovers costs first, so the real investor take depends on the agreement – treat this as a conservative proxy.');
  } else if (t.taxRegime === 'lng') {
    prov.citRate = provOf('tax.lng_note');
    notes.push('LNG: standard 15% corporate tax used. Parliament approved higher rates for LNG companies in 2016 subject to Royal Decree, and LNG projects are usually taxed under government agreements – confirm the rate with the Tax Authority.');
  }
  // VAT registration threshold: unregistered businesses cannot recover input VAT.
  if (revenueEst < val('tax.vat_threshold') && inputs.vatMode === 'recoverable') {
    inputs.vatMode = 'nonRecoverable';
    notes.push(`Expected turnover below the OMR ${val('tax.vat_threshold').toLocaleString()} VAT threshold: input VAT treated as non-recoverable (capitalised/expensed).`);
  }
  if (inputs.vatMode === 'recoverable') notes.push('VAT-registered taxable business: input VAT on construction is recovered (timing effect only); output VAT is excluded from revenue.');

  // AI-generated archetype: its engineering estimates are AI assumptions, and are labelled as such.
  if (t.aiGenerated) {
    for (const k of Object.keys(prov)) if (prov[k].cls === 'estimate' && prov[k].sources.includes('eng_estimate')) prov[k] = { ...prov[k], cls: 'ai', note: `AI-generated archetype (based on ${t.aiGenerated.baseTemplateId}): ${prov[k].note ?? ''}` };
    for (const r of inputs.rawMaterials) if (r.prov && r.prov.cls === 'estimate') r.prov = { ...r.prov, cls: 'ai' };
    notes.push('This project uses an AI-generated industry archetype. Every AI value is labelled “AI assumption” and should be replaced by quotations or verified data.');
  }

  // User-defined product: the figures the user typed are labelled as theirs; the rest comes from the base industry.
  if (t.userDefined) {
    const mine = (note: string) => ({ cls: 'user' as const, sources: [], confidence: 'medium' as const, note });
    prov.price = mine('Selling price entered by the user.');
    prov.equipmentCost = mine(`Delivered equipment cost entered by the user (at ${t.capacityRef.toLocaleString()} ${t.unit}/yr), scaled with exponent ${t.scaleExponent}.`);
    for (const r of inputs.rawMaterials) r.prov = mine('Material cost per unit entered by the user.');
    const base = findTemplate(t.userDefined.baseTemplateId);
    notes.push(`Your own product, built from the “${base?.name ?? t.userDefined.baseTemplateId}” industry: price, capacity, equipment cost, materials and electricity are yours; staff, cost factors, maintenance and the process diagram come from that industry. Get supplier quotations before deciding.`);
  }

  // ---- Apply AI estimates then user overrides (user wins).
  const ordered = Object.entries(spec.overrides).sort((a, b) => (a[1].by === b[1].by ? 0 : a[1].by === 'ai' ? -1 : 1));
  for (const [key, o] of ordered) {
    if (setPath(inputs, key, o.value)) {
      prov[key] = { cls: o.by === 'user' ? 'user' : 'ai', sources: o.sources ?? [], confidence: o.confidence ?? (o.by === 'user' ? 'high' : 'low'), note: o.note };
      if (key.startsWith('rawMaterials.')) {
        const idx = Number(key.split('.')[1]);
        if (inputs.rawMaterials[idx]) inputs.rawMaterials[idx].prov = prov[key];
      }
    }
  }
  // Customer-itemised equipment list: E is the sum of the lines; the imported share follows the lines marked imported.
  if (spec.equipmentEdit?.length) {
    const total = equipmentTotal(spec.equipmentEdit);
    const imp = spec.equipmentEdit.reduce((s, x) => s + (x.imported ? Math.max(0, x.qty) * Math.max(0, x.unitCost) : 0), 0);
    const quoted = spec.equipmentEdit.filter((x) => x.basis && !/^Equal split/.test(x.basis)).length;
    inputs.equipmentCost = total;
    inputs.importedEquipmentShare = total > 0 ? imp / total : 0;
    prov.equipmentCost = { cls: 'user', sources: [], confidence: quoted === spec.equipmentEdit.length ? 'high' : 'medium', note: `Sum of your equipment list (${spec.equipmentEdit.length} items, ${quoted} with your own basis or quotation). Fixed at this capacity – it does not rescale if the capacity changes.` };
    prov.importedEquipmentShare = { cls: 'user', sources: [], confidence: 'high', note: 'From the items you marked as imported (customs applies unless exempt).' };
  }
  // Construction period changed by an override: spread CAPEX evenly over the new period.
  if (inputs.capexPhasing.length !== Math.round(inputs.constructionYears)) {
    const n = Math.max(1, Math.round(inputs.constructionYears));
    inputs.constructionYears = n;
    inputs.capexPhasing = sCurve(n);
  }
  return { inputs, prov, template: t, location: loc, notes, derived: { mwp, pvLcoeOmrPerKwh: pvLcoe(loc), annualKwh: inputs.electricityKwhPerUnit * inputs.capacity, employees: inputs.labour.reduce((s, l) => s + l.count, 0), recommendedCapacity } };
}

/** Set a numeric value on a dotted path, e.g. "price", "rawMaterials.0.price", "labour.2.monthlySalary". */
export function setPath(obj: any, path: string, value: number): boolean {
  const parts = path.split('.');
  let o = obj;
  for (let k = 0; k < parts.length - 1; k++) {
    const p = /^\d+$/.test(parts[k]) ? Number(parts[k]) : parts[k];
    if (o[p] === undefined || o[p] === null) return false;
    o = o[p];
  }
  const last = /^\d+$/.test(parts[parts.length - 1]) ? Number(parts[parts.length - 1]) : parts[parts.length - 1];
  if (typeof o[last] !== 'number' && o[last] !== null) return false;
  o[last] = value;
  return true;
}

export function getPath(obj: any, path: string): number | undefined {
  return path.split('.').reduce((o, p) => (o === undefined || o === null ? undefined : o[/^\d+$/.test(p) ? Number(p) : p]), obj);
}

export { labourAnnual };

/** Typical S-curve share of capital spent in each construction year. */
export function sCurve(n: number): number[] {
  const table: Record<number, number[]> = { 1: [1], 2: [0.4, 0.6], 3: [0.25, 0.45, 0.3], 4: [0.15, 0.3, 0.35, 0.2], 5: [0.1, 0.2, 0.3, 0.25, 0.15] };
  if (table[n]) return [...table[n]];
  const w = Array.from({ length: n }, (_, k) => Math.sin((Math.PI * (k + 0.5)) / n));
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / sum);
}
