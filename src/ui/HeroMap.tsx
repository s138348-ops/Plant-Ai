// New hero visual for the "Mizan" identity: a stylised map of Oman with the
// candidate investment locations as a connected node network. Purely decorative,
// theme-aware through CSS variables; replaces the 3D plant render on the home hero.
// The coastline below is digitised from real reference coordinates for named points along
// Oman's coast and inland border (Sohar, Muscat, Qurayyat, Sur, Ras al Hadd – the Arabian
// Peninsula's easternmost point – Duqm, Salalah, and the desert border back up to Musandam),
// joined with straight segments rather than smoothed, so the distinctive eastward point at
// Ras al Hadd and the long Dhofar tail stay sharp and the silhouette reads as Oman.
const NODES: { id: string; name: string; x: number; y: number; tag: string }[] = [
  { id: 'sohar', name: 'Sohar', x: 260.6, y: 114.4, tag: 'Free Zone' },
  { id: 'muscat', name: 'Muscat', x: 342.6, y: 144.8, tag: 'Capital' },
  { id: 'sur', name: 'Sur', x: 397.4, y: 187.6, tag: 'Coastal' },
  { id: 'duqm', name: 'Duqm', x: 308.6, y: 307.8, tag: 'SEZ' },
  { id: 'salalah', name: 'Salalah', x: 133.5, y: 416.0, tag: 'Free Zone' },
];
const HUB_X = 342.6;
const HUB_Y = 144.8;

export default function HeroMap() {
  return (
    <svg className="hero-map" viewBox="0 0 480 460" role="img" aria-label="Map of Oman showing candidate investment locations" preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id="hmGlow" cx="55%" cy="38%" r="75%">
          <stop offset="0" className="hm-glow-a" />
          <stop offset="1" className="hm-glow-b" />
        </radialGradient>
        <linearGradient id="hmLand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="hm-land-a" />
          <stop offset="1" className="hm-land-b" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="480" height="460" fill="url(#hmGlow)" />

      {/* faint coordinate grid */}
      <g className="hm-grid">
        {[80, 160, 240, 320, 400].map((x) => <line key={`v${x}`} x1={x} y1="0" x2={x} y2="460" />)}
        {[80, 160, 240, 320, 400].map((y) => <line key={`h${y}`} x1="0" y1={y} x2="480" y2={y} />)}
      </g>

      {/* Oman landmass: mainland crescent + the separate Musandam peninsula to the north,
          traced from named coastline/border reference points (not copied from any existing
          map artwork) and joined with straight segments to keep the silhouette's sharp points */}
      <path
        className="hm-coast"
        fill="url(#hmLand)"
        d="M226.2 108.2 L238.3 109.4 L249.0 113.1 L260.6 114.4 L279.0 121.8 L293.6 130.8 L312.5 136.2 L332.4 141.5 L342.6 144.8 L349.9 148.1 L367.3 153.0 L379.0 163.7 L389.6 177.3 L397.4 187.6 L410.0 189.3 L393.0 213.1 L363.9 265.4 L337.7 289.3 L308.6 307.8 L282.0 332.5 L255.3 359.2 L223.8 379.8 L187.4 402.4 L162.6 416.8 L133.5 416.0 L107.3 425.1 L75.8 430.0 L70.0 334.5 L109.8 293.4 L153.4 252.2 L187.4 211.1 L206.8 182.3 L214.1 161.7 L216.5 141.1 L221.3 126.7 Z
           M231.0 30.8 L240.7 30.0 L244.1 38.2 L245.6 46.5 L240.7 54.7 L231.0 58.0 L226.2 52.6 L223.8 44.4 Z"
      />

      {/* topographic contour lines, inset from the same coastline */}
      <g className="hm-contour">
        <path d="M232.0 130.3 L260.2 135.4 L327.4 160.3 L372.3 195.4 L382.7 196.8 L299.5 293.9 L179.8 383.3 L134.5 390.1 L103.9 315.8 L216.1 191.0 L227.9 145.4" />
        <path d="M239.0 157.3 L259.6 161.0 L308.8 179.2 L341.7 204.9 L349.3 205.9 L288.4 277.0 L200.8 342.4 L167.7 347.4 L145.3 293.0 L227.4 201.7 L236.1 168.4" />
        <path d="M245.4 181.8 L259.2 184.3 L292.0 196.4 L313.9 213.5 L318.9 214.2 L278.4 261.6 L220.0 305.2 L197.9 308.5 L182.9 272.3 L237.7 211.4 L243.5 189.2" />
      </g>

      {/* links from each location to the capital node */}
      <g className="hm-link">
        {NODES.filter((n) => n.id !== 'muscat').map((n) => (
          <line key={n.id} x1={n.x} y1={n.y} x2={HUB_X} y2={HUB_Y} />
        ))}
      </g>

      {/* location markers */}
      {NODES.map((n, i) => (
        <g key={n.id} className={`hm-node${n.id === 'muscat' ? ' hub' : ''}`} transform={`translate(${n.x} ${n.y})`}>
          <circle className="hm-pulse" r="10" style={{ animationDelay: `${i * 0.5}s` }} />
          <circle className="hm-dot" r="5" />
          <g transform={n.id === 'sohar' || n.x <= 250 ? 'translate(-14 -4)' : 'translate(14 -4)'} textAnchor={n.id === 'sohar' || n.x <= 250 ? 'end' : 'start'}>
            <text className="hm-name" y="0">{n.name}</text>
            <text className="hm-tag" y="13">{n.tag}</text>
          </g>
        </g>
      ))}
    </svg>
  );
}
