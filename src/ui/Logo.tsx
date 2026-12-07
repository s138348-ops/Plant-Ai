import { useId } from 'react';

/**
 * Platform mark: a simplified silhouette of Oman – the mainland crescent along the Gulf of
 * Oman and Arabian Sea, with Musandam as its own small landmass to the north – built from
 * real coastline reference points, with a gold dot marking the capital, Muscat.
 * Original artwork; it deliberately avoids national emblems.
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
      <g fill={`url(#${id}cy)`} stroke="#ffffff" strokeOpacity="0.5" strokeWidth="0.6" strokeLinejoin="round">
        <path d="M17.46 13.63 C18.0 13.4 18.9 13.7 20.08 14.15 C21.2 14.6 23.5 16.2 24.44 16.59 C25.4 17.0 25.3 16.6 25.83 16.76 C26.4 16.9 26.9 16.9 27.57 17.46 C28.2 18.1 29.1 19.8 29.67 20.36 C30.2 20.9 31.2 19.5 30.89 20.6 C30.5 21.7 28.8 25.6 27.57 27.23 C26.3 28.9 24.8 29.0 23.39 30.54 C22.0 32.0 21.0 34.8 19.21 36.29 C17.5 37.8 14.3 39.2 12.93 39.78 C11.5 40.4 11.7 39.5 10.84 39.71 C10.0 39.9 8.7 42.1 8.05 41.0 C7.4 39.9 6.0 35.9 7.0 32.81 C8.0 29.7 12.5 24.8 13.97 22.34 C15.5 19.9 15.5 19.3 16.07 18.16 C16.6 17.0 16.9 16.1 17.11 15.37 C17.3 14.6 17.0 13.8 17.46 13.63 Z" />
        <path d="M18.44 7.0 C18.7 7.0 18.8 7.5 18.86 7.87 C18.9 8.2 18.9 8.7 18.68 8.92 C18.5 9.2 17.8 9.4 17.64 9.27 C17.4 9.1 17.3 8.4 17.46 8.05 C17.6 7.7 18.2 7.0 18.44 7.0 Z" />
      </g>
      <circle cx="25.83" cy="16.76" r="1.9" fill={`url(#${id}au)`} />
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
