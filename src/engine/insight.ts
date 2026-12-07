// Engineering-economics cross-checks and plain-language explanations built on top of the engine.
// Nothing here changes a model result: it explains results and compares them with textbook norms.
import type { Template } from '../data/templates';
import type { FullAnalysis } from './engineering';
import type { ModelResult } from './types';

// ---------------------------------------------------------------- operating labour (Turton et al.)
/**
 * Operators per shift from the Alkhayat–Gerrard correlation used by Turton et al. (2018, ch. 8):
 *   N_OL = (6.29 + 31.7·P² + 0.23·N_np)^0.5
 * P = processing steps handling particulate solids; N_np = non-particulate steps (compressors, towers,
 * reactors, heaters, exchangers – pumps, vessels and tanks excluded). Turton staffs each operator
 * position with ≈ 4.5 operators to cover continuous shift operation.
 */
const SOLIDS = new Set(['conveyor', 'crusher', 'filter', 'dryer', 'press']);
const NONPARTICULATE = new Set(['compressor', 'column', 'reactor', 'furnace', 'hx', 'cooler', 'electrolyser']);

export interface OperatorEstimate {
  applicable: boolean;
  P: number;
  Nnp: number;
  perShift: number;
  total: number;
  counted: string[];
}

export function turtonOperators(t: Template): OperatorEstimate {
  const nodes = t.pfd?.nodes ?? [];
  const solids = nodes.filter((n) => SOLIDS.has(n.symbol));
  const np = nodes.filter((n) => NONPARTICULATE.has(n.symbol));
  const P = solids.length;
  const Nnp = np.length;
  const applicable = (t.kind === 'process' || t.kind === 'water') && P + Nnp > 0;
  const perShift = Math.sqrt(6.29 + 31.7 * P * P + 0.23 * Nnp);
  return { applicable, P, Nnp, perShift, total: Math.ceil(perShift * 4.5), counted: [...solids, ...np].map((n) => n.label) };
}

// ---------------------------------------------------------------- Lang factor cross-check
const LANG: Record<string, { factor: number; label: string }> = {
  solid: { factor: 3.1, label: 'solid processing' },
  solidFluid: { factor: 3.63, label: 'solid–fluid processing' },
  fluid: { factor: 4.74, label: 'fluid processing' },
};

/** Ratio FCI/E from the detailed factorial estimate vs the Lang (1948) factor for the plant type. */
export function langCheck(t: Template, r: ModelResult): { applicable: boolean; ratio: number; lang: number; label: string; fciLang: number; diff: number } {
  const L = LANG[t.factorPreset];
  const ratio = r.capex.equipment > 0 ? r.capex.fci / r.capex.equipment : 0;
  if (!L) return { applicable: false, ratio, lang: 0, label: '', fciLang: 0, diff: 0 };
  const fciLang = L.factor * r.capex.equipment;
  return { applicable: true, ratio, lang: L.factor, label: L.label, fciLang, diff: r.capex.fci / fciLang - 1 };
}

// ---------------------------------------------------------------- total product cost (Peters, Timmerhaus & West)
export interface PtLine {
  group: 'Direct production cost' | 'Fixed charges' | 'Plant overhead' | 'General expenses';
  label: string;
  annual: number;
  share: number; // of total product cost
  typical?: string; // textbook norm
  check?: 'ok' | 'low' | 'high';
  measured?: string; // the value compared with the norm
}

/**
 * Re-arranges the engine's steady-state costs (base-year prices) into the total-product-cost format of
 * Peters, Timmerhaus & West (2003, ch. 6) and compares each item with the textbook range.
 */
export function totalProductCost(r: ModelResult): { lines: PtLine[]; tpc: number; unit: number } {
  const i = r.inputs;
  const v = (k: string) => r.opex.variable.filter((x) => x.key === k || x.key.startsWith(k)).reduce((s, x) => s + x.annual, 0);
  const f = (k: string) => r.opex.fixed.find((x) => x.key === k)?.annual ?? 0;
  const op = r.rows.filter((x) => x.phase === 'operation');
  const dep = op.slice(0, -1).reduce((s, x) => s + x.depreciation, 0) / Math.max(1, op.length - 1);
  const interest = op.reduce((s, x) => s + x.interest, 0) / Math.max(1, op.length);
  const fci = r.capex.fci;
  const raw: Omit<PtLine, 'share' | 'check'>[] = [
    { group: 'Direct production cost', label: 'Raw materials', annual: v('rm:'), typical: '10–80% of TPC' },
    { group: 'Direct production cost', label: 'Operating labour, supervision & social insurance', annual: f('labour'), typical: '10–20% of TPC (labour incl. supervision)' },
    { group: 'Direct production cost', label: 'Utilities (electricity, water, gas, fuel)', annual: v('electricity') + v('water') + v('gas') + v('fuel'), typical: '10–20% of TPC' },
    { group: 'Direct production cost', label: 'Maintenance & repairs', annual: f('maintenance'), typical: '2–10% of FCI per year' },
    { group: 'Direct production cost', label: 'Operating supplies, chemicals & consumables', annual: v('consumables') + v('othervar'), typical: '≈ 10–20% of maintenance' },
    { group: 'Fixed charges', label: 'Depreciation (tax basis, average)', annual: dep },
    { group: 'Fixed charges', label: 'Insurance', annual: f('insurance'), typical: '0.4–1% of FCI per year' },
    { group: 'Fixed charges', label: 'Land rent, licences & government fees', annual: f('rent') + f('licences') + f('otherfixed') },
    { group: 'Plant overhead', label: 'Plant overhead & administration', annual: f('admin'), typical: '50–70% of labour + maintenance (lumped); lower here because HSE, lab and admin staff are listed in the staffing table' },
    { group: 'General expenses', label: 'Distribution, packaging & marketing', annual: v('packaging') + v('transport') + v('marketing'), typical: '2–20% of TPC' },
    { group: 'General expenses', label: 'Financing (interest, average)', annual: interest, typical: '0–10% of TPC' },
  ];
  const tpc = raw.reduce((s, x) => s + x.annual, 0) - r.opex.byProductCredit;
  const prod = i.capacity * i.utilisation * i.salesFraction;
  const range = (x: number, lo: number, hi: number): PtLine['check'] => (x < lo ? 'low' : x > hi ? 'high' : 'ok');
  const lines: PtLine[] = raw.map((x) => {
    const share = tpc > 0 ? x.annual / tpc : 0;
    let check: PtLine['check'];
    let measured: string | undefined;
    if (x.label.startsWith('Maintenance') && fci > 0) {
      check = range(x.annual / fci, 0.02, 0.1);
      measured = `${((x.annual / fci) * 100).toFixed(1)}% of FCI`;
    } else if (x.label === 'Insurance' && fci > 0) {
      check = range(x.annual / fci, 0.004, 0.01);
      measured = `${((x.annual / fci) * 100).toFixed(2)}% of FCI`;
    } else if (x.label.startsWith('Utilities') || x.label.startsWith('Operating labour')) {
      check = range(share, 0.1, 0.2);
      measured = `${(share * 100).toFixed(0)}% of TPC`;
    } else if (x.label === 'Raw materials' && x.annual > 0) {
      check = range(share, 0.1, 0.8);
      measured = `${(share * 100).toFixed(0)}% of TPC`;
    } else if (x.label.startsWith('Plant overhead')) {
      const base = f('labour') + f('maintenance');
      check = base > 0 ? range(x.annual / base, 0.5, 0.7) : undefined;
      measured = base > 0 ? `${((x.annual / base) * 100).toFixed(0)}% of labour + maintenance` : undefined;
    } else if (x.label.startsWith('Distribution')) {
      check = range(share, 0.02, 0.2);
      measured = `${(share * 100).toFixed(0)}% of TPC`;
    }
    return { ...x, share, check, measured };
  });
  return { lines, tpc, unit: prod > 0 ? tpc / prod : 0 };
}

// ---------------------------------------------------------------- plain-language reading of the result
export interface PlainPoint { tone: 'good' | 'warn' | 'bad' | 'info'; title: string; text: string }

const m = (v: number) => {
  const a = Math.abs(v);
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(1)} million` : a >= 1e3 ? `${Math.round(a / 1e3).toLocaleString('en-US')} thousand` : Math.round(a).toLocaleString('en-US');
  return `${v < 0 ? '−' : ''}OMR ${s}`;
};
const p = (v: number) => `${(v * 100).toFixed(0)}%`;
const p1 = (v: number) => `${(v * 100).toFixed(1)}%`;
const pr = (v: number) => (Math.abs(v) < 10 ? v.toFixed(3) : Math.abs(v) < 1000 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US'));

/** The result explained in everyday language, in the order a first-time investor would ask. */
export function plainReading(a: FullAnalysis): PlainPoint[] {
  const r = a.result;
  const k = r.kpis;
  const i = r.inputs;
  const out: PlainPoint[] = [];
  const debt = r.capex.tci * i.debtFraction;
  out.push({ tone: 'info', title: 'How much money is needed', text: `About ${m(k.tci)} in total before the plant earns anything: ${m(r.capex.fci)} for the plant itself, the rest for start-up and the stock and cash needed to operate (working capital). With ${p(i.debtFraction)} bank finance that is roughly ${m(debt)} of loans and ${m(k.tci - debt)} from the owners.` });
  out.push({
    tone: k.netProfit > 0 ? 'good' : 'bad',
    title: 'Does it make a profit once running?',
    text: k.netProfit > 0
      ? `Yes. At full operation it sells about ${m(k.revenue)} a year and keeps about ${m(k.netProfit)} after all costs and tax (${p(k.netMargin)} of sales). One ${i.unit} costs about OMR ${pr(k.unitCost)} to make (including plant depreciation) and sells for OMR ${pr(i.price)}.`
      : `No. Even at full operation the costs (about OMR ${pr(k.unitCost)} per ${i.unit}) are higher than the selling price (OMR ${pr(i.price)}), so it loses about ${m(-k.netProfit)} a year.`,
  });
  out.push({
    tone: k.npv > 0 ? 'good' : 'bad',
    title: 'Is it worth the investment?',
    text: k.npv > 0
      ? `Yes, on the base assumptions. Over ${i.lifetime} years it returns all the money invested plus the ${p1(k.discountRate)} yearly return that investors and lenders expect, and still leaves ${m(k.npv)} extra in today's money (NPV). Its own yearly return (IRR) is ${k.irr === null ? 'not defined' : p1(k.irr)}, against ${p1(k.discountRate)} required.`
      : `Not on the base assumptions. Over ${i.lifetime} years it does not earn back the investment plus the ${p1(k.discountRate)} yearly return that investors and lenders expect; the shortfall is ${m(-k.npv)} in today's money (NPV).${k.msp !== null ? ` It would need a selling price of at least OMR ${pr(k.msp)} per ${i.unit} (now ${pr(i.price)}).` : ''}`,
  });
  out.push({
    tone: k.paybackSimple !== null && k.paybackSimple <= i.lifetime / 2 ? 'good' : k.paybackSimple !== null ? 'warn' : 'bad',
    title: 'When is the money back?',
    text: k.paybackSimple === null ? 'The cash invested is never recovered within the project life.' : `After about ${k.paybackSimple.toFixed(1)} years of operation (${k.paybackDiscounted === null ? 'never, if the time value of money is counted' : `${k.paybackDiscounted.toFixed(1)} years if the time value of money is counted`}).`,
  });
  const top = a.tor.bars[0];
  out.push({
    tone: a.mc.probPositive >= 0.7 ? 'good' : a.mc.probPositive >= 0.4 ? 'warn' : 'bad',
    title: 'How risky is it?',
    text: `In ${a.mc.n.toLocaleString('en-US')} simulations with uncertain prices and costs, ${p(a.mc.probPositive)} came out profitable.${top ? ` The result depends most on ${top.label.toLowerCase()}: within its plausible range the NPV moves by ${m(top.swing)}.` : ''}${k.breakEvenUtilisation !== null ? ` The plant must run at least ${p(k.breakEvenUtilisation)} of capacity to cover its costs.` : ''}`,
  });
  const dq = a.decision.dataQuality.score;
  out.push({ tone: dq >= 0.6 ? 'good' : dq >= 0.4 ? 'warn' : 'bad', title: 'How reliable are the numbers?', text: `Data quality ${Math.round(dq * 100)}/100. ${dq >= 0.6 ? 'Most key inputs come from official Omani sources or references.' : 'Several key inputs are estimates. Replace them with supplier quotations (equipment, raw materials, selling price) before deciding.'} This is a preliminary study (±30–50%), not a bankable feasibility study.` });
  return out;
}

// ---------------------------------------------------------------- glossary
export const GLOSSARY: { term: string; plain: string; formula?: string }[] = [
  { term: 'TCI – Total capital investment', plain: 'Everything you must spend before the plant brings in a riyal: building the plant (FCI), getting it started up, and the working capital to keep it running.', formula: 'TCI = FCI + start-up + working capital (+ non-recoverable VAT)' },
  { term: 'FCI – Fixed capital investment', plain: 'What the physical plant costs to build: equipment, installation, piping, buildings, engineering and a contingency allowance.', formula: 'FCI = Σ fᵢ·E (factorial method, Peters et al.)' },
  { term: 'Working capital', plain: 'Cash sitting in raw-material stock, finished goods not yet sold, and invoices customers haven\'t paid yet. You get it back at the end of the project.' },
  { term: 'OPEX – Operating cost', plain: 'What it costs to run the plant each year. Variable costs rise and fall with production — raw materials, utilities — while fixed costs stay put regardless: salaries, maintenance, insurance, rent.' },
  { term: 'Unit production cost', plain: 'The full cost of making a single unit of product, depreciation of the plant included.' },
  { term: 'MSP – Minimum selling price', plain: 'The lowest price the project can charge and still hit its required return, where NPV lands exactly at zero. Price above this and the project is creating value.' },
  { term: 'Discount rate / WACC', plain: 'The yearly return lenders and owners each demand, blended by how much of the money each one puts in. It\'s also the rate used to say money in the future is worth less than money today.', formula: 'WACC = D·r_d·(1−t) + E·r_e' },
  { term: 'NPV – Net present value', plain: 'Every future riyal in and out of the project, converted back to today\'s money. A positive number means the project clears more than the return it was required to hit.', formula: 'NPV = Σ CFₜ / (1+r)ᵗ' },
  { term: 'IRR – Internal rate of return', plain: 'The yearly return the project generates on its own. Set it against the discount rate: when IRR comes out above that rate, the project is worth doing.', formula: 'Σ CFₜ / (1+IRR)ᵗ = 0' },
  { term: 'ROI – Return on investment', plain: 'The average profit earned each year, shown as a share of everything invested.', formula: 'ROI = average net profit / TCI' },
  { term: 'Payback period', plain: 'How many years of operation it takes before the cash coming in matches what went in. The discounted version also accounts for money\'s time value.' },
  { term: 'Break-even capacity', plain: 'The output level at which sales revenue exactly covers every cost. Produce less than this and the plant is losing money.', formula: 'Break-even = fixed costs / (price − variable cost per unit)' },
  { term: 'DSCR – Debt service coverage ratio', plain: 'The cash on hand each year divided by that year\'s loan payment. Banks typically look for at least 1.2–1.3.' },
  { term: 'Sensitivity (tornado)', plain: 'Nudges one input at a time — price, CAPEX and so on — to see which single one swings the result the most.' },
  { term: 'Monte Carlo simulation', plain: 'Reruns the model hundreds of times, each time drawing random but believable values for the uncertain inputs, then tallies how often the project comes out profitable.' },
  { term: 'Tax holiday', plain: 'A stretch of years with no corporate income tax at all — for instance, 10 years for new enterprises set up in Omani free zones and special economic zones under Royal Decree 38/2025.' },
  { term: 'Depreciation', plain: 'The plant\'s cost written off gradually over its working life for tax purposes. No cash actually changes hands, but it lowers the tax bill.' },
  { term: 'Data classes', plain: 'Official comes from an Omani government body or regulator; Market is a published price; Reference is a textbook or international agency; Estimate is an engineering judgement call; AI was proposed by Claude; Customer is whatever you entered yourself.' },
];
