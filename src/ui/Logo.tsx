import { useId } from 'react';

/**
 * Platform mark: a simplified silhouette of Oman – the mainland crescent along the Gulf of
 * Oman and Arabian Sea, with its sharp eastward point near Sur/Ras al Hadd, and Musandam as
 * its own small landmass to the north – digitised from real coastline/border reference
 * points, with a gold dot marking the capital, Muscat. Original artwork; it deliberately
 * avoids national emblems.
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
        <path d="M22.94 13.04 L23.87 13.15 L24.69 13.48 L25.57 13.59 L26.98 14.26 L28.09 15.07 L29.54 15.56 L31.06 16.04 L31.83 16.33 L32.39 16.63 L33.72 17.07 L34.61 18.04 L35.43 19.26 L36.02 20.19 L36.98 20.33 L35.69 22.48 L33.46 27.19 L31.46 29.33 L29.24 31.0 L27.2 33.22 L25.17 35.63 L22.76 37.48 L19.98 39.52 L18.09 40.81 L15.87 40.74 L13.87 41.56 L11.46 42.0 L11.02 33.41 L14.06 29.7 L17.39 26.0 L19.98 22.3 L21.46 19.7 L22.02 17.85 L22.2 16.0 L22.57 14.7 Z" />
        <path d="M23.31 6.07 L24.06 6.0 L24.31 6.74 L24.43 7.48 L24.06 8.22 L23.31 8.52 L22.94 8.04 L22.76 7.3 Z" />
      </g>
      <circle cx="31.83" cy="16.33" r="1.7" fill={`url(#${id}au)`} />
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
