import type { ReactNode } from 'react';
import type { PageId } from '../state';

const P = (d: string) => <path d={d} />;
const ICONS: Record<string, ReactNode> = {
  home: P('M3.5 10.5 12 4l8.5 6.5V19a1 1 0 0 1-1 1H15v-5.5H9V20H4.5a1 1 0 0 1-1-1z'),
  guide: <>{P('M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z')}{P('M5 19.5A1.5 1.5 0 0 0 6.5 21H19')}{P('M9 7.5h6M9 11h4')}</>,
  saved: P('M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z'),
  dashboard: <>{P('M4 16a8 8 0 1 1 16 0')}{P('M12 16l3.5-4.5')}{P('M4 20h16')}</>,
  recommendations: <>{P('M9.5 18h5M10.5 21h3')}{P('M12 3a6 6 0 0 0-3.8 10.6c.6.5.8 1.2.8 1.9V16h6v-.5c0-.7.2-1.4.8-1.9A6 6 0 0 0 12 3z')}</>,
  assistant: <>{P('M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z')}{P('M8 8.5h8M8 11.5h5')}</>,
  reports: <>{P('M6 3h8.5L19 7.5V21H6z')}{P('M14 3v5h5')}{P('M9 12.5h7M9 16h7')}</>,
  capex: <><ellipse cx="12" cy="6" rx="7.5" ry="2.5" />{P('M4.5 6v6c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V6')}{P('M4.5 12v6c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-6')}</>,
  opex: <>{P('M19.5 10.5A7.5 7.5 0 0 0 5.6 7.4')}{P('M4.5 4v4h4')}{P('M4.5 13.5a7.5 7.5 0 0 0 13.9 3.1')}{P('M19.5 20v-4h-4')}</>,
  financial: <>{P('M4 4v16h16')}{P('M7.5 15l3.5-4 3 2.5 5-6')}</>,
  tax: <>{P('M18.5 5.5l-13 13')}<circle cx="7.5" cy="7.5" r="2.2" /><circle cx="16.5" cy="16.5" r="2.2" /></>,
  sensitivity: P('M12 3.5v17M6 6.5h12M8 10.5h8M4 14.5h16M9.5 18.5h5'),
  market: <>{P('M4 9.5 5.5 4.5h13L20 9.5')}{P('M4.5 9.5V20h15V9.5')}{P('M4 9.5h16')}{P('M9.5 20v-5.5h5V20')}</>,
  locations: <>{P('M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z')}<circle cx="12" cy="10" r="2.3" /></>,
  renewable: <><circle cx="12" cy="12" r="3.8" />{P('M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8')}</>,
  technical: <>{P('M9 3h6M10 3v6.2l-5 8.6A2 2 0 0 0 6.7 21h10.6a2 2 0 0 0 1.7-3.2l-5-8.6V3')}{P('M7.6 15h8.8')}</>,
  pfd: <><rect x="3" y="4" width="6" height="5" rx="1" /><rect x="15" y="4" width="6" height="5" rx="1" /><rect x="9" y="15" width="6" height="5" rx="1" />{P('M9 6.5h6M18 9v3.5h-6V15')}</>,
  layout: <><rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />{P('M3.5 10.5h7.5M11 3.5v17M11 15h9.5')}</>,
  database: <><ellipse cx="12" cy="5.5" rx="7.5" ry="2.5" />{P('M4.5 5.5v13c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5v-13')}{P('M4.5 12c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5')}</>,
  sources: <>{P('M12 3l7.5 3v6c0 4.4-3.2 8.1-7.5 9-4.3-.9-7.5-4.6-7.5-9V6z')}{P('M8.8 12l2.3 2.3 4.2-4.6')}</>,
  validation: <>{P('M4 20h16')}{P('M6 20V11M10 20V7M14 20v-6M18 20V4')}<circle cx="18" cy="4" r="1.6" /></>,
  settings: <>{P('M4 7h16M4 12h16M4 17h16')}<circle cx="9" cy="7" r="1.9" fill="var(--icon-bg, #fff)" /><circle cx="15" cy="12" r="1.9" fill="var(--icon-bg, #fff)" /><circle cx="8" cy="17" r="1.9" fill="var(--icon-bg, #fff)" /></>,
  menu: P('M4 7h16M4 12h16M4 17h16'),
  lock: <><rect x="5" y="11" width="14" height="9.5" rx="2" />{P('M8 11V8a4 4 0 0 1 8 0v3')}</>,
  close: P('M6 6l12 12M18 6 6 18'),
  arrow: P('M5 12h14M13 6l6 6-6 6'),
  check: P('M5 12.5l4.5 4.5L19 7.5'),
  chat: <>{P('M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z')}{P('M8 9h.01M12 9h.01M16 9h.01')}</>,
  spark: P('M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6'),
  sun: <><circle cx="12" cy="12" r="4.3" />{P('M12 2.5v2.4M12 19.1v2.4M4.6 4.6l1.7 1.7M17.7 17.7l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7')}</>,
  moon: P('M20 14.2A8.5 8.5 0 1 1 9.8 4a6.7 6.7 0 0 0 10.2 10.2z'),
  auto: <><circle cx="12" cy="12" r="8.5" />{P('M12 3.5v17')}<path d="M12 3.5A8.5 8.5 0 0 1 12 20.5z" fill="currentColor" stroke="none" /></>,
  globe: <><circle cx="12" cy="12" r="8.5" />{P('M3.5 12h17M12 3.5c2.6 2.3 4 5.3 4 8.5s-1.4 6.2-4 8.5c-2.6-2.3-4-5.3-4-8.5s1.4-6.2 4-8.5z')}</>,
};

export function Icon({ name, size = 20, className }: { name: PageId | keyof typeof ICONS; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`icon${className ? ' ' + className : ''}`}>
      {ICONS[name] ?? ICONS.spark}
    </svg>
  );
}
