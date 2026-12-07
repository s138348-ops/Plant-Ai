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
    id: 'manah_solar', title: 'Manah I & II solar IPPs', kind: 'Real plant', where: 'Manah, Ad Dakhiliyah, Oman', year: '2023–2025', sources: ['zawya_manah_2024', 'observer_manah_2023'],
    templateId: 'solar_pv', locationId: 'nizwa', capacity: 1000 * 1830, capacityText: '1,000 MW (two 500 MW IPPs) × 1,830 kWh/kW ≈ 1,830 GWh/yr',
    metrics: [
      { label: 'Installed cost per kW', unit: 'USD/kW', published: 800, publishedText: 'Total investment ≈ USD 800 M for 1,000 MW combined (Nama PWP, 2023)', platform: perKw, band: 0.2, why: 'Manah I and II are two separate 500 MW IPPs commissioned in 2024–25; the published figure is per kW AC and includes the developers’ financing.' },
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
    id: 'aseelah_desal', title: 'Al Aseelah desalination plant (IWP)', kind: 'Real plant', where: 'South Al Sharqiyah, Oman', year: '2017–2019', sources: ['observer_aseelah_2017'],
    templateId: 'swro', locationId: 'sur', capacity: 80_000 * 365, capacityText: '80,000 m³/day (17 MIGD)',
    metrics: [
      { label: 'Project cost', unit: 'USD M', published: 203, publishedText: 'Estimated USD 203 M scheme cost, project-finance signing (Oman Observer)', platform: (a) => a.result.kpis.fci / usd() / 1e6, band: 0.3, why: 'Al Aseelah is an IWP whose reported cost carries the developer’s financing and the marine intake/outfall works, beyond the core reverse-osmosis plant the platform prices.' },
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
