// Deterministic engineering-economics primitives.
// All functions are pure; cash flows are end-of-year, index 0 = first year of the project (t = 0).

/** Net present value. cf[0] is at t=0 (undiscounted). */
export function npv(rate: number, cf: number[]): number {
  let s = 0;
  for (let t = 0; t < cf.length; t++) s += cf[t] / Math.pow(1 + rate, t);
  return s;
}

/** Discount factor series 1/(1+r)^t */
export function discountFactors(rate: number, n: number): number[] {
  return Array.from({ length: n }, (_, t) => 1 / Math.pow(1 + rate, t));
}

/**
 * Internal rate of return by bracketed bisection on NPV(r)=0, refined with secant steps.
 * Returns null when the cash-flow series has no sign change or no root in (-99%, 1000%).
 */
export function irr(cf: number[]): number | null {
  const hasNeg = cf.some((v) => v < 0);
  const hasPos = cf.some((v) => v > 0);
  if (!hasNeg || !hasPos) return null;
  // Scan for a bracket starting from low rates so the economically meaningful (lowest) root is found.
  const grid = [-0.99, -0.9, -0.75, -0.5, -0.3, -0.2, -0.1, -0.05, 0, 0.02, 0.05, 0.08, 0.1, 0.15, 0.2, 0.3, 0.5, 0.75, 1, 2, 5, 10];
  let lo: number | null = null;
  let hi: number | null = null;
  for (let i = 0; i < grid.length - 1; i++) {
    const a = npv(grid[i], cf);
    const b = npv(grid[i + 1], cf);
    if (a === 0) return grid[i];
    if (a * b < 0) {
      lo = grid[i];
      hi = grid[i + 1];
      break;
    }
  }
  if (lo === null || hi === null) return null;
  let a: number = lo;
  let b: number = hi;
  let flo = npv(a, cf);
  for (let k = 0; k < 200; k++) {
    const mid: number = (a + b) / 2;
    const fm = npv(mid, cf);
    if (Math.abs(fm) < 1e-9 || b - a < 1e-12) return mid;
    if (flo * fm < 0) b = mid;
    else {
      a = mid;
      flo = fm;
    }
  }
  return (a + b) / 2;
}

/**
 * Payback period measured from t=0 of the series, with linear interpolation within the year
 * in which cumulative cash flow turns non-negative. Returns null if never paid back.
 */
export function paybackFromStart(cf: number[]): number | null {
  let cum = 0;
  for (let t = 0; t < cf.length; t++) {
    const prev = cum;
    cum += cf[t];
    if (cum >= 0 && t > 0 && prev < 0) {
      const frac = cf[t] !== 0 ? -prev / cf[t] : 0;
      return t - 1 + frac;
    }
  }
  return null;
}

/** Capital recovery factor: annuity payment per unit present value. */
export function crf(rate: number, n: number): number {
  if (n <= 0) return 1;
  if (Math.abs(rate) < 1e-12) return 1 / n;
  const f = Math.pow(1 + rate, n);
  return (rate * f) / (f - 1);
}

/** Straight-line depreciation schedule. */
export function straightLine(cost: number, salvage: number, life: number, years: number): number[] {
  const d = life > 0 ? (cost - salvage) / life : 0;
  return Array.from({ length: years }, (_, i) => (i < life ? d : 0));
}

/** Declining-balance (net-book-value pool) depreciation at a fixed rate. */
export function decliningBalance(cost: number, rate: number, years: number): number[] {
  const out: number[] = [];
  let nbv = cost;
  for (let i = 0; i < years; i++) {
    const d = nbv * rate;
    out.push(d);
    nbv -= d;
  }
  return out;
}

export interface LoanSchedule {
  drawdown: number[];
  interest: number[];
  principal: number[];
  balance: number[]; // closing balance
}

/**
 * Loan with drawdowns during construction (interest paid in cash during construction),
 * optional grace years after the start of operation (interest only), then level annuity repayment.
 */
export function loanSchedule(
  draws: number[],
  rate: number,
  firstOpYearIndex: number,
  graceYears: number,
  tenorYears: number,
  totalYears: number,
): LoanSchedule {
  const drawdown = Array(totalYears).fill(0);
  const interest = Array(totalYears).fill(0);
  const principal = Array(totalYears).fill(0);
  const balance = Array(totalYears).fill(0);
  let bal = 0;
  const repayStart = firstOpYearIndex + graceYears;
  let payment = 0;
  for (let t = 0; t < totalYears; t++) {
    const opening = bal;
    const draw = draws[t] ?? 0;
    drawdown[t] = draw;
    // Interest on opening balance plus half of the year's drawdown (mid-year drawing convention).
    interest[t] = opening * rate + draw * rate * 0.5;
    bal = opening + draw;
    if (t === repayStart) payment = bal * crf(rate, tenorYears);
    if (t >= repayStart && t < repayStart + tenorYears && bal > 1e-9) {
      // Level annuity: principal = payment − interest; the final instalment clears any residual.
      const p = t === repayStart + tenorYears - 1 ? bal : Math.min(bal, Math.max(0, payment - interest[t]));
      principal[t] = p;
      bal -= p;
    }
    balance[t] = bal;
  }
  return { drawdown, interest, principal, balance };
}

/** Find x in [lo,hi] with f(x)=0 by bisection; f must change sign. */
export function bisect(f: (x: number) => number, lo: number, hi: number, tol = 1e-7, maxIter = 200): number | null {
  let flo = f(lo);
  const fhi = f(hi);
  if (Number.isNaN(flo) || Number.isNaN(fhi) || flo * fhi > 0) return null;
  for (let i = 0; i < maxIter; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (Math.abs(fm) < tol || (hi - lo) / 2 < tol) return mid;
    if (flo * fm < 0) hi = mid;
    else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

/** Deterministic PRNG (mulberry32) for reproducible Monte Carlo runs. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sample a triangular distribution (min, mode, max) from a uniform u in [0,1). */
export function triangular(u: number, a: number, c: number, b: number): number {
  if (b <= a) return c;
  const fc = (c - a) / (b - a);
  return u < fc ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c));
}

export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return NaN;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
