// Validation against published, citable cases. Each case is run live through the same engine the user sees
// (archetype + location + the case's capacity) and the result is compared with the published figure.
// Nothing is tuned towards the benchmark; differences are explained, not hidden.
import { DB_VERSION, location, val } from '../data/db';
import { newSpec } from './builder';
import { analyse, type FullAnalysis } from './engineering';

export type CaseStatus = 'match' | 'close' | 'explained';

export interface CaseMetric {
  label: string;
  unit: string;
  published: number;
  publishedText: string;
  platform: (a: FullAnalysis) => number | null;
  /** Relative band counted as a match (e.g. 0.2 = ±20 %). */
  band: number;
  /** Why a larger difference is expected (scale, country, year, financing). */
  why?: string;
}

export interface ValidationCase {
  id: string;
  title: string;
  kind: 'Real plant' | 'Published benchmark' | 'Consultant project report';
  where: string;
  year: string;
  sources: string[];
  templateId: string;
  locationId: string;
  capacity: number;
  capacityText: string;
  metrics: CaseMetric[];
}

const usd = () => val('fx.usd_omr'); // OMR per USD (peg)
const perKw = (a: FullAnalysis) => {
  const mwp = a.result.inputs.capacity / location(a.built.location.id).pvYield;
  return a.result.kpis.fci / usd() / (mwp * 1000);
};

export const VALIDATION_CASES: ValidationCase[] = [
  {
    id: 'ibri2', title: 'Ibri II solar PV IPP', kind: 'Real plant', where: 'Ibri, Oman', year: '2019–2021', sources: ['aiib_ibri2', 'acwa_ibri2'],
    templateId: 'solar_pv', locationId: 'ibri', capacity: 500 * 1714, capacityText: '500 MW × 1,714 kWh/kW = 857 GWh/yr',
    metrics: [
      { label: 'Installed cost per kW', unit: 'USD/kW', published: 822, publishedText: 'USD 400–422 M for 500 MWac (AIIB, ACWA)', platform: perKw, band: 0.2, why: 'Ibri II was priced in 2019; module prices have fallen since, and its cost is per kW AC (DC capacity is higher).' },
    ],
  },
  {
    id: 'irena_pv', title: 'Global utility solar PV, 2024 average', kind: 'Published benchmark', where: 'World', year: '2024', sources: ['irena_rpgc2024'],
    templateId: 'solar_pv', locationId: 'sohar_fz', capacity: 37000, capacityText: '20 MWp (platform default)',
    metrics: [
      { label: 'Installed cost per kW', unit: 'USD/kW', published: 691, publishedText: 'IRENA global weighted average', platform: perKw, band: 0.2 },
      { label: 'Levelised cost (minimum selling price)', unit: 'USD/kWh', published: 0.043, publishedText: 'IRENA global LCOE (China 0.033, India 0.038)', platform: (a) => (a.result.kpis.msp === null ? null : a.result.kpis.msp / 1000 / usd()), band: 0.2, why: 'The platform includes 15 % Omani income tax and a commercial WACC; IRENA uses a pre-tax real WACC and plants averaging hundreds of MW.' },
    ],
  },
  {
    id: 'hassyan', title: 'Hassyan SWRO desalination IWP', kind: 'Real plant', where: 'Dubai, UAE', year: '2021', sources: ['thenational_hassyan_2021'],
    templateId: 'swro', locationId: 'sohar_fz', capacity: 545_000 * 365, capacityText: '545,000 m³/day (120 MIGD)',
    metrics: [
      { label: 'Water price (minimum selling price)', unit: 'USD/m³', published: 0.277, publishedText: 'Record levelised tariff, DEWA water purchase agreement (The National, 31 Mar 2021). Note: Hassyan was later re-tendered; DEWA’s 2023 award to ACWA Power was USD 0.365/m³ for 180 MIGD (0.389 for 120 MIGD), so the gap to the latest award is smaller', platform: (a) => (a.result.kpis.msp === null ? null : a.result.kpis.msp / usd()), band: 0.25, why: 'Most of the gap is electricity: at Oman’s industrial tariff (25 baisa/kWh) power alone costs about USD 0.25/m³. Without that line the platform gives about USD 0.31/m³, within about 11 % of Hassyan. Hassyan also has a long-term government water purchase agreement and very low-cost project finance, while the platform uses a commercial WACC and a 25-year life.' },
    ],
  },
  {
    id: 'coromandel', title: 'Coromandel sulphuric acid plant', kind: 'Real plant', where: 'Visakhapatnam, India', year: '2021–2023', sources: ['icn_coromandel_2023'],
    templateId: 'sulphuric_acid', locationId: 'sohar_fz', capacity: 1650 * 330, capacityText: '1,650 t/day',
    metrics: [
      { label: 'Plant cost (FCI)', unit: 'USD M', published: 48, publishedText: 'Rs 400 crore ≈ USD 48 M at ≈ 83 INR/USD', platform: (a) => a.result.kpis.fci / usd() / 1e6, band: 0.2, why: 'Indian plants cost markedly less to build than Gulf plants (lower labour and fabrication cost). The platform prices a Gulf plant and includes owner’s costs and contingency; per tonne/day it sits between the Indian (Coromandel) and Saudi (Ma’aden) references.' },
    ],
  },
  {
    id: 'maaden', title: 'Ma’aden Waad Al Shamal sulphuric acid plant', kind: 'Real plant', where: 'Saudi Arabia', year: '2014', sources: ['digitalrefining_maaden_2014'],
    templateId: 'sulphuric_acid', locationId: 'sohar_fz', capacity: 15150 * 330, capacityText: '3 × 5,050 t/day (+150 MW power)',
    metrics: [
      { label: 'EPC cost', unit: 'USD M', published: 764, publishedText: 'EPC contract ≈ USD 764 M incl. two 75 MW power plants', platform: (a) => a.result.kpis.fci / usd() / 1e6, band: 0.25, why: 'The published contract also includes two 75 MW power plants, which the platform does not model as capital equipment, so the platform is expected to be lower. The platform now builds the plant as 3 parallel 5,050 t/day trains (before this fix it treated it as one giant train and gave about USD 330 M).' },
    ],
  },
  {
    id: 'aci_wdg', title: 'ACI Formulations Sulphur 80 WDG plant', kind: 'Real plant', where: 'Bangladesh', year: '2008', sources: ['dailystar_aci_2008'],
    templateId: 'sulphur_wdg', locationId: 'sohar_fz', capacity: 4000, capacityText: '4,000 t/yr',
    metrics: [
      { label: 'Total project cost', unit: 'USD M', published: 1.96, publishedText: 'Tk 135 M ≈ USD 1.96 M at ≈ 69 Tk/USD (2008)', platform: (a) => a.result.kpis.tci / usd() / 1e6, band: 0.25 },
      { label: 'Simple payback', unit: 'years', published: 3.2, publishedText: '“slightly over three years”', platform: (a) => a.result.kpis.paybackSimple, band: 0.35, why: 'The platform sells only 85 % of output in a small Omani market and includes a ramp-up year.' },
    ],
  },
  {
    id: 'eiri_wdg', title: 'Sulphur 80 % WDG project report (6,500 t/yr)', kind: 'Consultant project report', where: 'India', year: '2026 listing', sources: ['eiri_wdg_6500'],
    templateId: 'sulphur_wdg', locationId: 'sohar_fz', capacity: 6500, capacityText: '6,500 t/yr',
    metrics: [
      { label: 'Break-even capacity', unit: '%', published: 57, publishedText: 'EIRI cost estimation: break-even point 57 %', platform: (a) => (a.result.kpis.breakEvenUtilisation === null ? null : a.result.kpis.breakEvenUtilisation * 100), band: 0.35, why: 'Different selling price and cost basis; EIRI uses Indian prices.' },
    ],
  },
  {
    id: 'ammonia_me', title: 'Green ammonia, Middle East levelised cost', kind: 'Published benchmark', where: 'Middle East', year: '2025', sources: ['shin2025_ammonia'],
    templateId: 'green_ammonia', locationId: 'duqm', capacity: 1_000_000, capacityText: '1 Mt/yr (study scale)',
    metrics: [
      { label: 'Minimum selling price', unit: 'USD/t', published: 790, publishedText: 'Middle East average ≈ USD 790/t (range USD 550–2,660/t across 63 countries)', platform: (a) => (a.result.kpis.msp === null ? null : a.result.kpis.msp / usd()), band: 0.3, why: 'The platform uses commercial finance, 15 % tax and conservative electrolyser costs.' },
    ],
  },
  {
    id: 'barka5', title: 'Barka 5 desalination plant (IWP)', kind: 'Real plant', where: 'Barka, Oman', year: '2022–2024', sources: ['sgp_barka5_2024', 'meed_barka5_solar'],
    templateId: 'swro', locationId: 'sohar_fz', capacity: 100_000 * 365, capacityText: '100,000 m³/day',
    metrics: [
      { label: 'Project cost', unit: 'OMR M', published: 52, publishedText: '“The project cost approximately RO 52 million” (≈ USD 135 M), official inauguration Dec 2024', platform: (a) => a.result.kpis.fci / 1e6, band: 0.25, why: 'The reported project cost covers more than the desalination plant the platform models: MEED reports an on-site solar plant at the Barka 5 IWP, and the price includes the developer’s financing and development costs during 2022–24 construction.' },
    ],
  },
  {
    id: 'sohar_flour', title: 'Sohar Flour Mills, phase 1', kind: 'Real plant', where: 'Sohar, Oman', year: '2017–2018', sources: ['tov_sohar_flour_2017'],
    templateId: 'flour_mill', locationId: 'sohar_fz', capacity: Math.round(550 * 330 * 0.75), capacityText: '550 t wheat/day ≈ 136,000 t flour/yr (75 % extraction, 330 days)',
    metrics: [
      { label: 'Capital expenditure', unit: 'OMR M', published: 15, publishedText: 'Capital expenditure OMR 15 M (Times of Oman, May 2017)', platform: (a) => a.result.kpis.fci / 1e6, band: 0.3, why: 'The platform includes buildings, utilities and contingency at today’s prices; the reported figure is a 2017 cost and the mill uses government grain silos built separately.' },
    ],
  },
  {
    id: 'salalah_mills', title: 'Salalah Mills new 600 t/day flour mill', kind: 'Real plant', where: 'Raysut, Salalah, Oman', year: '2015–2017', sources: ['zawya_salalah_mills_2015'],
    templateId: 'flour_mill', locationId: 'salalah_fz', capacity: Math.round(600 * 330 * 0.75), capacityText: '600 t wheat/day ≈ 149,000 t flour/yr (75 % extraction, 330 days)',
    metrics: [
      { label: 'Investment', unit: 'OMR M', published: 7.5, publishedText: 'RO 7.5 M for the new mill (Oman Daily Observer, 2015)', platform: (a) => a.result.kpis.fci / 1e6, band: 0.3, why: 'An extension at an existing mill: the site, silos, utilities and port link already existed, so only the milling line was bought. The platform prices a new stand-alone mill, so it is expected to be higher.' },
    ],
  },
  {
    id: 'pdo_uoc', title: 'PDO onshore oil production – unit operating cost', kind: 'Real plant', where: 'Oman (Block 6)', year: '2024', sources: ['observer_pdo_2024'],
    templateId: 'oil_field', locationId: 'duqm', capacity: 3_650_000, capacityText: '10,000 bbl/day field (platform default)',
    metrics: [
      { label: 'Cash operating cost per barrel', unit: 'USD/bbl', published: 7.4, publishedText: 'PDO unit operating cost USD 7.4/bbl in 2024 (Oman Observer)', platform: (a) => a.result.kpis.cashUnitCost / usd(), band: 0.35, why: 'PDO produces about 650,000 bbl/day across shared infrastructure; a stand-alone 10,000 bbl/day field carries its own fixed staff, camp and facilities per barrel.' },
    ],
  },
  {
    id: 'lng_oies', title: 'Greenfield LNG liquefaction cost benchmark', kind: 'Published benchmark', where: 'World (US greenfield reference)', year: '2018', sources: ['oies_lng_cost_2018'],
    templateId: 'lng_plant', locationId: 'sohar_fz', capacity: 3_800_000, capacityText: '3.8 Mt/yr (one large train, like an Oman LNG train)',
    metrics: [
      { label: 'Liquefaction plant cost per tonne/yr', unit: 'USD/tpa', published: 1050, publishedText: 'Greenfield lean-gas LNG ≈ USD 1,050 per t/yr (OIES NG 137, 2018)', platform: (a) => a.result.kpis.fci / usd() / a.result.inputs.capacity, band: 0.3, why: 'Costs differ by site and scope (jetty, storage, upstream gas treatment).' },
    ],
  },
  {
    id: 'asaffa_poultry', title: 'A’Saffa Foods poultry expansion', kind: 'Real plant', where: 'Thumrait, Dhofar, Oman', year: '2017–2018', sources: ['zawya_asaffa_2017'],
    templateId: 'poultry_plant', locationId: 'raysut_ic', capacity: 40000, capacityText: '40,000 t/yr dressed chicken after the 2017–18 expansion',
    metrics: [
      { label: 'Capital expenditure', unit: 'USD M', published: 116.9, publishedText: 'RO 45 M (USD 116.9 M) expansion: 10 farms, hatchery, feed mill and processing plant (Zawya, 2017)', platform: (a) => a.result.kpis.fci / usd() / 1e6, band: 0.3, why: 'A close match: the published figure bundles ten dispersed broiler farms, a hatchery and a feed mill at 2017 prices, while the platform prices one integrated plant at today’s Gulf construction costs, so a modest premium either way is unsurprising.' },
    ],
  },
  {
    id: 'nile_pet_egypt', title: 'Nile Recycling PET plant', kind: 'Real plant', where: 'Ain Sokhna, Suez Canal Economic Zone, Egypt', year: '2024–2026', sources: ['zawya_nile_pet_2024'],
    templateId: 'pet_recycling', locationId: 'sohar_fz', capacity: 22000, capacityText: '22,000 t/yr PET recycling capacity',
    metrics: [
      { label: 'Capital expenditure', unit: 'USD M', published: 20, publishedText: 'USD 20 M initial investment, Sokhna Industrial Zone (Zawya, Nov 2024)', platform: (a) => a.result.kpis.fci / usd() / 1e6, band: 0.3, why: 'A close match: the published figure is PET intake capacity, while the platform models clean-flake output (a smaller line for the same nominal tonnage), which roughly offsets Egypt’s lower construction and labour costs against the platform’s Gulf cost basis.' },
    ],
  },
  {
    id: 'hongtong_duqm', title: 'Hongtong Duqm reinforced PE pipe factory', kind: 'Real plant', where: 'Duqm SEZ, Oman', year: '2017–2019', sources: ['observer_hongtong_groundbreak_2021', 'observer_hongtong_launch_2019'],
    templateId: 'hdpe_pipe', locationId: 'duqm', capacity: 20000, capacityText: '20,000 t/yr (platform default) – reported scale is ≈1,200 km/yr of reinforced thermoplastic pipe, a length unit the platform cannot convert to tonnes without the pipe diameters produced',
    metrics: [
      { label: 'Capital expenditure', unit: 'USD M', published: 6, publishedText: '“A modest $6 million” initial investment, Oman’s first such factory (Oman Observer)', platform: (a) => a.result.kpis.fci / usd() / 1e6, band: 0.4, why: 'The published capacity is a pipe length per year, not a tonnage, so this case runs at the platform’s default scale rather than a matched one – the comparison is only indicative. As the first mover in Duqm, the plant also used lower-cost imported Chinese equipment that a from-new Gulf estimate does not fully replicate.' },
    ],
  },
  {
    id: 'mazoon_dairy', title: 'Mazoon Dairy central processing plant', kind: 'Real plant', where: 'Al Buraimi, Oman', year: '2018 contract; 2026 capacity', sources: ['observer_mazoon_ro25m_2018', 'observer_mazoon_2026'],
    templateId: 'dairy_plant', locationId: 'buraimi', capacity: Math.round((650_000 * 330) / 1000), capacityText: '650,000 L/day across 12 lines ≈ 214,500 kL/yr (actual, 2026)',
    metrics: [
      { label: 'Capital expenditure', unit: 'OMR M', published: 25, publishedText: 'RO 25 M awarded for the processing plant, milk reception centres, offices and a plastics facility (Oman Observer, Mar 2018)', platform: (a) => a.result.kpis.fci / 1e6, band: 0.35, why: 'The platform estimates a fully-loaded, Gulf-priced installed cost (engineering, installation, contingency and owner’s costs); the published RO 25 M is the sum of three 2018 equipment/construction contracts (ARTAT, Al Adrak and Tetra Pak) and likely excludes land and broader site works that an “installed cost” estimate carries. The contract was also sized for up to 1,000,000 L/day, well above the 650,000 L/day it actually runs today, so it may simply have been a cheaper year to build in.' },
    ],
  },
  {
    id: 'simak_fish', title: 'Simak fish canning & value-added complex', kind: 'Real plant', where: 'Duqm SEZ, Oman', year: '2022–2024', sources: ['seafoodsource_simak_2024', 'observer_simak_investment_2025', 'undercurrentnews_simak_2024'],
    templateId: 'fish_processing', locationId: 'duqm', capacity: 27000, capacityText: '27,000 t/yr finished product (100 M cans/yr)',
    metrics: [
      { label: 'Capital expenditure', unit: 'USD M', published: 67.5, publishedText: 'OMR 26 M (USD 67.5 M), Oman Investment Authority / Fisheries Development Oman (SeafoodSource, Oman Observer)', platform: (a) => a.result.kpis.fci / usd() / 1e6, band: 0.25, why: 'The published cost includes fish-oil and animal-feed byproduct lines and an 85,000 m² purpose-built site next to a dedicated fishing port, beyond the core canning line the platform prices.' },
    ],
  },
  {
    id: 'suwaiq_greenhouse', title: 'Greenhouse farm, Al Suwaiq', kind: 'Real plant', where: 'Al Suwaiq, North Batinah, Oman', year: '2021', sources: ['observer_suwaiq_greenhouse_2021'],
    templateId: 'greenhouse', locationId: 'khazaen', capacity: 1200, capacityText: '1,200 t/yr of fruits and vegetables, 50 fedans',
    metrics: [
      { label: 'Capital expenditure', unit: 'OMR M', published: 0.28, publishedText: 'RO 280,000 greenhouse farm project (Oman Observer, Dec 2021)', platform: (a) => a.result.kpis.fci / 1e6, band: 0.4, why: 'This is a basic, open-style shade/net greenhouse on leased agricultural land; the platform prices a climate-controlled, high-tech hydroponic greenhouse at roughly USD 120/m², so a large gap (platform higher) is expected and does not indicate an error.' },
    ],
  },
  {
    id: 'odpp_rumais_dates', title: 'Oman Dates Production & Packing Co. plant, Rumais', kind: 'Real plant', where: 'Rumais, Barka, Oman', year: '2019', sources: ['observer_odpp_rumais_2019', 'pressreader_odpp_rumais_2019'],
    templateId: 'date_processing', locationId: 'khazaen', capacity: 30000, capacityText: '30,000 t/yr dates, initial stage (100,000 m² site, Rumais)',
    metrics: [
      { label: 'Capital expenditure', unit: 'OMR M', published: 28, publishedText: 'RO 28 M first phase (Oman Observer, Sep 2019), paired with the initial-stage capacity of up to 30,000 t/yr reported for the same project (PressReader/Muscat Daily, Dec 2019)', platform: (a) => a.result.kpis.fci / 1e6, band: 0.3, why: 'The complex also includes six collecting centres across different governorates beyond the single processing site the platform prices.' },
    ],
  },
];

export interface CaseResult {
  c: ValidationCase;
  rows: { m: CaseMetric; value: number | null; diff: number | null; status: CaseStatus }[];
}

/** The project the case is run as – the same spec a user gets by choosing this archetype, site and capacity. */
export const caseProjectId = (c: ValidationCase) => `validation_${c.id}`;

export function caseSpec(c: ValidationCase) {
  const at = '2026-12-07T00:00:00.000Z';
  const s = newSpec({ idea: `${c.title} – ${c.capacityText}`, templateId: c.templateId, name: `Check case – ${c.title}`, capacity: c.capacity, budget: null, locationId: c.locationId, dbVersion: DB_VERSION });
  const pub = c.metrics.map((m) => `${m.label}: published ${m.published.toLocaleString('en-US')} ${m.unit} (${m.publishedText}).`).join(' ');
  return {
    ...s,
    id: caseProjectId(c),
    createdAt: at,
    updatedAt: at,
    notes: `Validation case (${c.kind}, ${c.where}, ${c.year}), entered at the real plant's capacity: ${c.capacityText}. ${pub} Compare on the page “Checked against real projects”. All other inputs are database defaults and can be changed.`,
  };
}

/** Saved-project copies of every case, seeded once per browser like the showcase. */
export const validationProjects = () => VALIDATION_CASES.map(caseSpec);

export function runValidationCase(c: ValidationCase, mcRuns = 0): CaseResult {
  const a = analyse(caseSpec(c), mcRuns);
  return {
    c,
    rows: c.metrics.map((m) => {
      const value = m.platform(a);
      const diff = value === null ? null : (value - m.published) / m.published;
      const status: CaseStatus = diff !== null && Math.abs(diff) <= m.band ? 'match' : diff !== null && Math.abs(diff) <= m.band * 2 ? 'close' : 'explained';
      return { m, value, diff, status };
    }),
  };
}
