// Omani economic database access layer. The JSON files are the versioned store; user-added
// versions (via the Database page) are layered on top and kept in local storage / project files.
import dpJson from './datapoints.json';
import locJson from './locations.json';
import srcJson from './sources.json';
import type { DataPoint, Provenance, Source } from '../engine/types';

export interface Location {
  id: string;
  name: string;
  nameAr: string;
  lat: number;
  lon: number;
  governorate: string;
  zoneType: string;
  authority: string;
  sources: string[];
  landRent: { dp: string; byClass?: Record<string, string> };
  taxHolidayYears: number;
  optionalHolidayDp?: string;
  customsExempt: boolean;
  vatZeroRated: boolean;
  omanisation: string;
  port: string;
  portKm: number;
  muscatKm: number;
  gas: boolean;
  gasNote?: string;
  pvYield: number;
  pvYieldMethod: string;
  windMs: number;
  windNote?: string;
  scores: { labour: number; infrastructure: number; supportingIndustry: number; expansion: number; environment: number };
  advantages: string[];
  constraints: string[];
}

export const DB_VERSION: string = dpJson.dbVersion;
let datapoints: DataPoint[] = dpJson.datapoints as DataPoint[];
export const SOURCES: Source[] = srcJson.sources as Source[];
export const LOCATIONS: Location[] = locJson.locations as Location[];

/** Local, user-maintained DB updates (new versions of datapoints). Previous versions are retained. */
export interface DpVersion extends DataPoint {
  supersedes?: string;
  versionDate: string;
}
let userVersions: DpVersion[] = [];
export function setUserVersions(v: DpVersion[]) {
  userVersions = v;
}
export function getUserVersions() {
  return userVersions;
}

export function allDatapoints(): DataPoint[] {
  const latest = new Map<string, DataPoint>();
  for (const d of datapoints) latest.set(d.id, d);
  for (const v of [...userVersions].sort((a, b) => a.versionDate.localeCompare(b.versionDate))) latest.set(v.id, v);
  return [...latest.values()];
}

export function history(id: string): DataPoint[] {
  return [...datapoints.filter((d) => d.id === id), ...userVersions.filter((v) => v.id === id)];
}

export function dp(id: string): DataPoint {
  const d = allDatapoints().find((x) => x.id === id);
  if (!d) throw new Error(`Unknown datapoint ${id}`);
  return d;
}

export function val(id: string): number {
  return dp(id).value;
}

export function provOf(id: string, note?: string): Provenance {
  const d = dp(id);
  return { cls: d.cls, sources: d.sources, confidence: d.confidence, dp: id, note: note ?? d.method ?? d.notes };
}

export function source(id: string): Source | undefined {
  return SOURCES.find((s) => s.id === id);
}

export function location(id: string): Location {
  const l = LOCATIONS.find((x) => x.id === id);
  if (!l) throw new Error(`Unknown location ${id}`);
  return l;
}

/** Freshness rules by category: days after verification when a value should be re-checked. */
export const FRESHNESS_DAYS: Record<string, number> = {
  tax: 180, utility: 365, fuel: 31, macro: 92, labour: 365, land: 365, logistics: 180, construction: 365, renewable: 730, environment: 1825, permits: 365, investment: 365, byproduct: 730, commodity: 62,
};

export function freshness(d: DataPoint, today = new Date()): { ageDays: number; status: 'fresh' | 'due' | 'stale'; limit: number } {
  const limit = FRESHNESS_DAYS[d.category] ?? 365;
  // Age since last verification against the source (data vintage is shown separately via effective/published dates).
  const ref = d.verified;
  const age = Math.max(0, Math.round((today.getTime() - new Date(ref).getTime()) / 86400000));
  const status = age <= limit ? 'fresh' : age <= limit * 2 ? 'due' : 'stale';
  return { ageDays: age, status, limit };
}

export const CLASS_LABEL: Record<string, string> = {
  official: 'Official verified',
  market: 'Verified market',
  reference: 'Published engineering reference',
  estimate: 'Engineering estimate',
  ai: 'AI assumption',
  user: 'Customer-provided',
};
