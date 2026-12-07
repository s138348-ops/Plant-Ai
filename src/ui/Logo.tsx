import { useId } from 'react';

/**
 * Platform mark — "Desert Editorial" identity: an antique-gold eight-point khatam star
 * (two overlapping squares, a motif from Omani carved-wood screens) on a deep-maroon tile,
 * with a small gold sun disc at its centre. Original geometric artwork; no national emblem,
 * no map. Pairs with the Fraunces serif wordmark.
 */
export function LogoMark({ size = 36, title }: { size?: number; title?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title} className="logo-mark">
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c2e3b" />
          <stop offset="1" stopColor="#4a1a24" />
        </linearGradient>
        <linearGradient id={`${id}gold`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#b8862f" />
          <stop offset="0.55" stopColor="#e6c15a" />
          <stop offset="1" stopColor="#f3dd9a" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill={`url(#${id}bg)`} />
      <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="12.25" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.5" />
      <g fill="none" stroke={`url(#${id}gold)`} strokeWidth="1.9" strokeLinejoin="round">
        <path d="M12.5 12.5 H35.5 V35.5 H12.5 Z" />
        <path d="M24 8.5 L39.5 24 L24 39.5 L8.5 24 Z" />
      </g>
      <circle cx="24" cy="24" r="4.4" fill={`url(#${id}gold)`} />
      <circle cx="24" cy="24" r="1.7" fill="#5a1f29" />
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
