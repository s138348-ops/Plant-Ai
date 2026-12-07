// Core data contracts shared by the engine, AI layer, UI and exporters.

export type DataClass = 'official' | 'market' | 'reference' | 'estimate' | 'ai' | 'user';
export type Confidence = 'high' | 'medium' | 'low';

export interface Source {
  id: string;
  title: string;
  publisher: string;
  url: string;
  published?: string;
  effective?: string;
  retrieved: string;
  kind: string;
  retrievedInBuild: boolean;
  notes?: string;
}

export interface DataPoint {
  id: string;
  label: string;
  value: number;
  unit: string;
  low?: number;
  high?: number;
  cls: DataClass;
  sources: string[];
  appliesTo?: string;
  method?: string;
  notes?: string;
  effective?: string;
  confidence: Confidence;
  verified: string;
  category: string;
}

/** Provenance attached to every model input so the UI and report can show where it came from. */
export interface Provenance {
  cls: DataClass;
  sources: string[]; // Source ids
  note?: string;
  confidence: Confidence;
  dp?: string; // DataPoint id when it came from the database
}

export interface CostLine {
  name: string;
  qtyPerUnit: number; // quantity of input per unit of product
  unit: string; // unit of the input, e.g. 't', 'kg', 'm3'
  price: number; // OMR per input unit (delivered, ex-VAT)
  importedShare?: number; // 0..1 share imported from outside GCC (customs applies if not exempt)
  prov?: Provenance;
}

export interface ByProduct {
  name: string;
  qtyPerUnit: number;
  unit: string;
  price: number; // OMR per unit
  prov?: Provenance;
}

export interface LabourLine {
  role: string;
  count: number;
  monthlySalary: number; // OMR base salary
  omani: boolean;
}

export interface CapexFactors {
  // Fractions of delivered purchased-equipment cost (E). Peters, Timmerhaus & West (2003) structure.
  installation: number;
  instrumentation: number;
  piping: number;
  electrical: number;
  buildings: number;
  yard: number;
  serviceFacilities: number;
  engineering: number;
  construction: number;
  legal: number;
  contractorFee: number;
  contingency: number;
}

export type VatMode = 'recoverable' | 'nonRecoverable' | 'zoneZeroRated';

export interface ModelInputs {
  // ---- Project specification
  productName: string;
  unit: string; // product unit (t, MWh, m3, cups ...)
  capacity: number; // product units per year at 100% utilisation
  operatingHours: number; // h/yr (information + unit conversions)
  utilisation: number; // steady-state utilisation (0..1)
  rampUp: number[]; // utilisation multipliers for first operating years (e.g. [0.6, 0.85])
  constructionYears: number;
  capexPhasing: number[]; // fractions of FCI per construction year (sum 1)
  lifetime: number; // operating years
  baseYear: number; // calendar year of t=0

  // ---- CAPEX
  equipmentCost: number; // E: delivered purchased-equipment cost, OMR (ex-VAT, ex-customs)
  importedEquipmentShare: number; // share of E imported from outside GCC
  factors: CapexFactors;
  landArea: number; // m2
  landPurchase: number; // OMR one-off (0 when leased)
  sitePrep: number; // OMR one-off
  otherCapex: { label: string; amount: number }[];
  startupPct: number; // start-up expenses as fraction of FCI
  workingCapitalPct: number; // fraction of FCI (Peters: 10–20%)
  salvagePct: number; // fraction of depreciable FCI recovered at end of life
  buildingShareOfDepreciable?: number; // optional override

  // ---- OPEX (variable, per unit of product)
  rawMaterials: CostLine[];
  electricityKwhPerUnit: number;
  electricityPrice: number; // OMR/kWh
  waterM3PerUnit: number;
  waterPrice: number; // OMR/m3
  gasMMBtuPerUnit: number;
  gasPriceUsd: number; // USD/MMBtu (HHV/GCV basis)
  gasSupply?: 'pipeline' | 'lng' | 'lpg' | 'lpg_export' | 'diesel'; // how the gas reaches the plant
  gasLhv?: number; // net calorific value used for mass conversions, GJ/t (= MJ/kg)
  fuelLPerUnit: number;
  fuelPrice: number; // OMR/L
  consumablesPerUnit: number; // OMR/unit
  packagingPerUnit: number; // OMR/unit
  transportKmToMarket: number; // km per unit shipped (road)
  transportTonnesPerUnit: number; // tonnes shipped per unit product
  freightRate: number; // OMR per t·km
  otherVariablePerUnit: number;
  byProducts: ByProduct[];

  // ---- OPEX (fixed, per year)
  labour: LabourLine[];
  socialOmani: number; // employer fraction
  socialExpat: number;
  expatOverhead: number; // fraction of base salary
  maintenancePct: number; // of FCI per year
  insurancePct: number; // of FCI per year
  landRentPerM2: number; // OMR/m2/yr
  adminPctOfLabour: number; // plant overhead / G&A as fraction of labour cost
  licencesAnnual: number; // OMR/yr
  otherFixedAnnual: number; // OMR/yr
  marketingPctRevenue: number; // selling expenses fraction of revenue

  // ---- Revenue
  price: number; // OMR per product unit (ex-VAT, ex-works / delivered as stated)
  salesFraction: number; // share of production that can be sold (market constraint)
  priceEscalation: number; // per year
  costEscalation: number; // per year
  labourEscalation: number; // per year, Omani salaries (mandatory annual increment, MR 317/2025); expat salaries follow costEscalation

  // ---- Tax & regulation
  citRate: number;
  taxHolidayYears: number; // years of CIT exemption from first operating year
  lossCarryForwardYears: number;
  depBuildingRate: number; // straight-line
  depMachineryRate: number; // declining balance pool
  customsRate: number;
  customsExempt: boolean;
  vatRate: number;
  vatMode: VatMode;

  // ---- Financing
  debtFraction: number; // share of (FCI + start-up) financed by debt
  interestRate: number;
  loanTenor: number; // repayment years
  graceYears: number; // after start of operation
  costOfEquity: number;
  discountRateOverride: number | null; // if null, WACC is used
  inflation: number; // general inflation (information; escalation inputs drive cash flows)
}

export interface CapexBreakdown {
  lines: { key: string; label: string; amount: number; basis: string }[];
  equipment: number;
  customsOnEquipment: number;
  direct: number;
  indirect: number;
  contingency: number;
  fci: number; // fixed capital investment (depreciable + land purchase + site prep)
  nonRecoverableVat: number;
  startup: number;
  workingCapital: number;
  land: number;
  tci: number; // total capital investment
  depreciableBuildings: number;
  depreciableMachinery: number;
}

export interface OpexBreakdown {
  variable: { key: string; label: string; perUnit: number; annual: number }[];
  fixed: { key: string; label: string; annual: number }[];
  variableAnnual: number; // at steady state, base-year prices
  fixedAnnual: number;
  labourAnnual: number;
  omaniLabourWithOverhead: number; // Omani salaries + social insurance + their share of admin overhead (escalates at labourEscalation)
  byProductCredit: number;
}

export interface YearRow {
  t: number;
  year: number;
  phase: 'construction' | 'operation';
  utilisation: number;
  production: number;
  sales: number;
  revenue: number;
  byProductRevenue: number;
  variableCost: number;
  fixedCost: number;
  opex: number;
  ebitda: number;
  depreciation: number;
  ebit: number;
  interest: number;
  ebt: number;
  taxableIncome: number;
  tax: number;
  netProfit: number;
  capex: number;
  workingCapitalChange: number;
  vatTiming: number; // recoverable VAT paid (-) / refunded (+)
  salvage: number;
  fcffUnlevered: number; // project free cash flow (unlevered, after unlevered tax)
  lossesExpiredUnlevered: number; // tax losses (unlevered basis) expiring unused at the start of the year
  loanDraw: number;
  principal: number;
  fcfe: number; // equity free cash flow
  cumulativeFcff: number;
  discountedFcff: number;
  cumulativeDiscountedFcff: number;
  debtService: number;
  dscr: number | null;
}

export interface Kpis {
  tci: number;
  fci: number;
  fixedOpex: number;
  variableOpex: number;
  revenue: number; // steady-state annual
  netProfit: number; // steady-state annual
  avgNetProfit: number;
  unitCost: number; // total production cost per unit incl. depreciation (steady state)
  cashUnitCost: number;
  msp: number | null; // minimum selling price for NPV = 0
  npv: number;
  irr: number | null;
  equityNpv: number;
  equityIrr: number | null;
  roi: number; // avg annual net profit / TCI
  paybackSimple: number | null; // years from start of operations
  paybackDiscounted: number | null;
  breakEvenUtilisation: number | null; // fraction of capacity
  breakEvenUnits: number | null;
  breakEvenPrice: number;
  breakEvenRevenue: number | null;
  profitabilityIndex: number;
  minDscr: number | null;
  avgDscr: number | null;
  wacc: number;
  discountRate: number;
  grossMargin: number;
  netMargin: number;
  ebitda: number;
}

export interface ModelResult {
  inputs: ModelInputs;
  capex: CapexBreakdown;
  opex: OpexBreakdown;
  rows: YearRow[];
  kpis: Kpis;
  warnings: string[];
}
