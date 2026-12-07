import { useId } from 'react';

/**
 * Platform mark "Ascent": three stacked chevrons – the Hajar ridgeline read as a rising arrow.
 * The two lower ridges are the data and the analysis; the gold peak is the investment decision.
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
      <g fill="none" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 37 24 28 36 37" stroke={`url(#${id}cy)`} strokeOpacity="0.55" />
        <path d="M12 29 24 20 36 29" stroke={`url(#${id}cy)`} />
        <path d="M15.5 18.5 24 12 32.5 18.5" stroke={`url(#${id}au)`} />
      </g>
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
          Oman <span className="lockup-thin">Feasibility Calculator</span>
        </span>
        {sub && <span className="lockup-sub">{sub}</span>}
      </span>
    </span>
  );
}
