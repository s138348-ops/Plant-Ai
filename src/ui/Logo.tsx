import { useId } from 'react';

/**
 * Platform mark: a simplified silhouette of Oman, traced from a published political-boundary
 * map (country outline and the capital's position only – not the source map's colours, grid
 * or labels) and redrawn from scratch as a plain two-tone shape, with a gold dot marking the
 * capital, Muscat. Original artwork; it deliberately avoids national emblems.
 */
export function LogoMark({ size = 36, title }: { size?: number; title?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title} className="logo-mark">
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f766e" />
          <stop offset="1" stopColor="#06302b" />
        </linearGradient>
        <linearGradient id={`${id}cy`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#5eead4" />
          <stop offset="1" stopColor="#d6fff4" />
        </linearGradient>
        <linearGradient id={`${id}au`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#f0a531" />
          <stop offset="1" stopColor="#ffd98a" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill={`url(#${id}bg)`} />
      <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="12.25" fill="none" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.5" />
      <g fill={`url(#${id}cy)`} stroke="#ffffff" strokeOpacity="0.5" strokeWidth="0.5" strokeLinejoin="round">
        <path d="M25.81 6.0 L25.08 6.55 L24.15 6.0 L24.03 8.27 L24.71 8.95 L23.29 9.32 L22.19 13.74 L23.6 16.08 L26.06 18.23 L24.83 18.17 L24.46 18.72 L23.48 16.63 L21.45 23.39 L11.25 26.71 L11.0 28.19 L14.75 34.89 L16.41 34.64 L17.95 33.6 L21.7 33.54 L22.74 30.83 L25.75 30.46 L27.47 27.51 L30.67 26.78 L30.05 24.32 L31.04 21.49 L32.08 21.0 L32.14 21.8 L32.94 21.61 L37.0 15.22 L37.0 14.24 L35.83 14.17 L33.5 10.79 L27.84 9.44 Z" />
      </g>
      <circle cx="32.87" cy="11.35" r="1.7" fill={`url(#${id}au)`} />
    </svg>
  );
}

/** Mark + wordmark, used in the sidebar and on the cover of exports. */
export function LogoLockup({ size = 40, sub }: { size?: number; sub?: string }) {
  return (
    <span className="lockup">
      <LogoMark size={size} />
      <span className="lockup-text">
        <span className="lockup-name">
          Oman <span className="lockup-thin">Project Feasibility Calculator</span>
        </span>
        {sub && <span className="lockup-sub">{sub}</span>}
      </span>
    </span>
  );
}
