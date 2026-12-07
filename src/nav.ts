import type { PageId } from './state';

export interface NavItem { id: PageId; label: string; needsProject: boolean }
export interface NavGroup { group: string; hint: string; items: NavItem[] }

/** Menu grouped by the question a first-time user is asking. Every page is kept. */
export const NAV: NavGroup[] = [
  { group: 'Start', hint: 'Your idea and your projects', items: [
    { id: 'home', label: 'Home & projects', needsProject: false },
    { id: 'guide', label: 'Guide & glossary', needsProject: false },
    { id: 'saved', label: 'Saved projects & comparison', needsProject: false },
  ] },
  { group: 'Your result', hint: 'Is the idea worth it?', items: [
    { id: 'dashboard', label: 'Executive dashboard', needsProject: true },
    { id: 'recommendations', label: 'AI recommendations', needsProject: true },
    { id: 'assistant', label: 'AI project assistant', needsProject: true },
    { id: 'reports', label: 'Report generation', needsProject: true },
  ] },
  { group: 'Money', hint: 'Investment, costs, profit, tax, risk', items: [
    { id: 'capex', label: 'Capital expenditure', needsProject: true },
    { id: 'opex', label: 'Operating expenditure', needsProject: true },
    { id: 'financial', label: 'Financial analysis', needsProject: true },
    { id: 'tax', label: 'Taxation & regulations', needsProject: true },
    { id: 'sensitivity', label: 'Sensitivity & risk', needsProject: true },
  ] },
  { group: 'Market & location', hint: 'Customers, site and energy', items: [
    { id: 'market', label: 'Market analysis', needsProject: true },
    { id: 'locations', label: 'Location comparison', needsProject: true },
    { id: 'renewable', label: 'Renewable energy', needsProject: true },
  ] },
  { group: 'Plant design', hint: 'Process, equipment and layout', items: [
    { id: 'technical', label: 'Technical & engineering', needsProject: true },
    { id: 'pfd', label: 'Process flow diagram', needsProject: true },
    { id: 'layout', label: 'Plant layout & area', needsProject: true },
  ] },
  { group: 'Data & settings', hint: 'Cited Omani data and sources', items: [
    { id: 'database', label: 'Omani economic database', needsProject: false },
    { id: 'validation', label: 'Checked against real projects', needsProject: false },
    { id: 'sources', label: 'Sources & verification', needsProject: false },
    { id: 'settings', label: 'Settings', needsProject: false },
  ] },
];

export const NAV_ITEMS = NAV.flatMap((g) => g.items);
export const groupOf = (p: PageId) => NAV.find((g) => g.items.some((i) => i.id === p));
export const itemOf = (p: PageId) => NAV_ITEMS.find((i) => i.id === p)!;

/** The five-step path shown above every page once a project exists. */
export type JourneyKey = 'idea' | 'data' | 'result' | 'details' | 'report';
export const JOURNEY: { key: JourneyKey; label: string; page: PageId; anchor?: string }[] = [
  { key: 'idea', label: 'Idea', page: 'home' },
  { key: 'data', label: 'Project data', page: 'home', anchor: 'setup' },
  { key: 'result', label: 'Result', page: 'dashboard' },
  { key: 'details', label: 'Details', page: 'financial' },
  { key: 'report', label: 'Report', page: 'reports' },
];
export function journeyStep(p: PageId, hasProject: boolean): JourneyKey | null {
  if (p === 'home') return hasProject ? 'data' : 'idea';
  if (p === 'dashboard' || p === 'recommendations' || p === 'assistant') return 'result';
  if (p === 'reports') return 'report';
  const g = groupOf(p)?.group;
  if (g === 'Money' || g === 'Market & location' || g === 'Plant design') return 'details';
  return null;
}
