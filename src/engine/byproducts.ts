// By-product assessment: is each by-product sellable, and what does selling it add to the company?
// Uses only the deterministic model. Market values come from the cited database; nothing is invented.
import { dp, val } from '../data/db';
import { projectNpv } from './model';
import type { ModelInputs } from './types';

export type ByVerdict = 'counted' | 'buyer_needed' | 'not_sellable';

export interface ByMarket {
  match: RegExp;
  /** Database datapoint holding the market value, if a cited one exists. */
  dpId?: string;
  /** Converts the datapoint value to OMR per by-product unit. */
  toOmr?: (v: number) => number;
  buyers: string;
  conditions: string;
}

const eurOmr = () => val('fx.eur_usd') * val('fx.usd_omr');

/** Known markets for the by-products the archetypes produce. Extend with cited datapoints only. */
export const BY_MARKETS: ByMarket[] = [
  {
    match: /oxygen|o₂|o2\b/i,
    dpId: 'byproduct.o2_industrial',
    toOmr: (v) => v * eurOmr(),
    buyers: 'Steel plants, refineries, wastewater treatment, aquaculture; medical oxygen after purification.',
    conditions: 'Needs a buyer within reach: a pipeline or liquid-oxygen trucking up to about 200–300 km. Air separation units compete at very low cost, so a long-term offtake contract is needed before counting it.',
  },
  {
    match: /electricity|power export/i,
    dpId: 'elec.crt',
    toOmr: (v) => v * 1000,
    buyers: 'A neighbouring plant under a private supply agreement (it avoids buying grid power), or the grid through OPWP/Nama with an APSR licence.',
    conditions: 'Valued here at the industrial grid tariff a neighbour would otherwise pay. Selling to the grid needs a licence and a power purchase agreement; prices are not public.',
  },
  { match: /date pit/i, buyers: 'Animal-feed mills, date-pit coffee and oil producers.', conditions: 'Dry and store; collected by local feed traders.' },
  { match: /fish/i, buyers: 'Fishmeal and fish-oil plants (Duqm, Al Wusta, Dhofar).', conditions: 'Must be chilled and delivered daily to a licensed fishmeal plant.' },
  { match: /cap|label|pp|pe\b|plastic/i, buyers: 'Plastic recyclers and regrind traders.', conditions: 'Sort, bale and keep clean.' },
];

export interface ByRow {
  index: number;
  name: string;
  unit: string;
  qtyPerYear: number;
  price: number; // OMR per unit used in the project now
  revenuePerYear: number; // at steady state, base-year prices
  shareOfRevenue: number;
  npvAdded: number; // NPV with the by-product sold minus NPV without it
  verdict: ByVerdict;
  market?: ByMarket;
  marketPrice?: number; // OMR per unit from the cited database (conservative low end)
  marketPriceHigh?: number;
  potentialRevenue?: number; // if sold at the market price
  potentialNpv?: number;
  sources: string[];
}

export function assessByProducts(i: ModelInputs): { rows: ByRow[]; totalRevenue: number; totalNpvAdded: number; productRevenue: number } {
  const prod = i.capacity * i.utilisation;
  const productRevenue = prod * i.price * i.salesFraction;
  const base = projectNpv(i);
  const rows = i.byProducts.map((b, index): ByRow => {
    const market = BY_MARKETS.find((m) => m.match.test(b.name));
    const qtyPerYear = b.qtyPerUnit * prod;
    const revenuePerYear = qtyPerYear * b.price;
    const without = { ...i, byProducts: i.byProducts.map((x, k) => (k === index ? { ...x, price: 0 } : x)) };
    const npvAdded = b.price > 0 ? base - projectNpv(without) : 0;
    let marketPrice: number | undefined, marketPriceHigh: number | undefined, sources: string[] = b.prov?.sources ?? [];
    if (market?.dpId) {
      const d = dp(market.dpId);
      const conv = market.toOmr ?? ((v: number) => v);
      marketPrice = conv(d.low ?? d.value);
      marketPriceHigh = conv(d.high ?? d.value);
      sources = [...d.sources, ...(market.dpId === 'byproduct.o2_industrial' ? dp('fx.eur_usd').sources : [])];
    }
    const verdict: ByVerdict = b.price > 0 ? 'counted' : market ? 'buyer_needed' : 'not_sellable';
    let potentialRevenue: number | undefined, potentialNpv: number | undefined;
    if (verdict === 'buyer_needed' && marketPrice) {
      potentialRevenue = qtyPerYear * marketPrice;
      const withSale = { ...i, byProducts: i.byProducts.map((x, k) => (k === index ? { ...x, price: marketPrice! } : x)) };
      potentialNpv = projectNpv(withSale) - base;
    }
    return { index, name: b.name, unit: b.unit, qtyPerYear, price: b.price, revenuePerYear, shareOfRevenue: productRevenue > 0 ? revenuePerYear / productRevenue : 0, npvAdded, verdict, market, marketPrice, marketPriceHigh, potentialRevenue, potentialNpv, sources };
  });
  return { rows, totalRevenue: rows.reduce((s, r) => s + r.revenuePerYear, 0), totalNpvAdded: rows.reduce((s, r) => s + r.npvAdded, 0), productRevenue };
}
