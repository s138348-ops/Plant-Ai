// Hero visual for the "Mizan" identity: a stylised map of Oman with the candidate investment
// locations as a connected node network. Purely decorative, theme-aware through CSS variables.
// The coastline below is traced, point by point, from a published political-boundary map of
// Oman (country outline and city positions only – geographic facts, not the source map's own
// colours, grid, labels or artwork), then redrawn from scratch in the site's own theme as a
// plain two-colour silhouette with straight segments, so the distinctive Musandam peninsula,
// the Gulf-of-Oman coast and the long Dhofar tail toward Salalah all read clearly as Oman.
const NODES: { id: string; name: string; x: number; y: number; tag: string }[] = [
  { id: 'sohar', name: 'Sohar', x: 285.2, y: 57.0, tag: 'Free Zone' },
  { id: 'muscat', name: 'Muscat', x: 354.6, y: 102.0, tag: 'Capital' },
  { id: 'sur', name: 'Sur', x: 387.8, y: 125.0, tag: 'Coastal' },
  { id: 'duqm', name: 'Duqm', x: 318.6, y: 267.6, tag: 'SEZ' },
  { id: 'salalah', name: 'Salalah', x: 157.2, y: 393.0, tag: 'Free Zone' },
];
const HUB_X = 354.6;
const HUB_Y = 102.0;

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

      {/* Oman landmass, traced coastline-by-coastline (see note above) and redrawn as one
          plain filled silhouette in the site's own gradient – no grid, colour key or label
          survives from the source; only the country's outline does. */}
      <path
        className="hm-coast"
        fill="url(#hmLand)"
        d="M262.8 32.4 L253.2 39.6 L241.2 32.4 L239.6 62.0 L248.4 70.8 L230.0 75.6 L215.6 133.2 L234.0 163.6 L266.0 191.6 L250.0 190.8 L245.2 198.0 L232.4 170.8 L206.0 258.8 L73.2 302.0 L70.0 321.2 L118.8 408.4 L140.4 405.2 L160.4 391.6 L209.2 390.8 L222.8 355.6 L262.0 350.8 L284.4 312.4 L326.0 302.8 L318.0 270.8 L330.8 234.0 L344.4 227.6 L345.2 238.0 L355.6 235.6 L408.4 152.4 L408.4 139.6 L393.2 138.8 L362.8 94.8 L289.2 77.2 Z"
      />

      {/* topographic contour lines, inset from the same coastline */}
      <g className="hm-contour">
        <path d="M262.1 64.6 L254.2 70.5 L244.4 64.6 L243.1 88.9 L250.3 96.1 L235.2 100.0 L223.4 147.2 L238.5 172.2 L264.7 195.1 L251.6 194.5 L247.7 200.4 L237.2 178.1 L215.5 250.2 L106.6 285.7 L104.0 301.4 L144.0 372.9 L161.8 370.3 L178.2 359.1 L218.2 358.5 L229.3 329.6 L261.5 325.7 L279.8 294.2 L313.9 286.3 L307.4 260.1 L317.9 229.9 L329.0 224.6 L329.7 233.2 L338.2 231.2 L381.5 163.0 L381.5 152.5 L369.0 151.8 L344.1 115.7 L283.8 101.3 Z" />
        <path d="M261.3 103.9 L255.5 108.2 L248.3 103.9 L247.4 121.7 L252.6 127.0 L241.6 129.8 L233.0 164.4 L244.0 182.6 L263.2 199.4 L253.6 199.0 L250.7 203.3 L243.0 187.0 L227.2 239.8 L147.5 265.7 L145.6 277.2 L174.9 329.5 L187.8 327.6 L199.8 319.4 L229.1 319.0 L237.3 297.8 L260.8 295.0 L274.2 271.9 L299.2 266.2 L294.4 247.0 L302.1 224.9 L310.2 221.0 L310.7 227.3 L317.0 225.8 L348.6 175.9 L348.6 168.2 L339.5 167.8 L321.3 141.4 L277.1 130.8 Z" />
        <path d="M260.5 139.7 L256.7 142.6 L251.9 139.7 L251.3 151.5 L254.8 155.0 L247.4 157.0 L241.7 180.0 L249.0 192.2 L261.8 203.4 L255.4 203.0 L253.5 205.9 L248.4 195.0 L237.8 230.2 L184.7 247.5 L183.4 255.2 L202.9 290.1 L211.6 288.8 L219.6 283.4 L239.1 283.0 L244.5 269.0 L260.2 267.0 L269.2 251.7 L285.8 247.8 L282.6 235.0 L287.7 220.3 L293.2 217.8 L293.5 221.9 L297.7 221.0 L318.8 187.7 L318.8 182.6 L312.7 182.2 L300.5 164.6 L271.1 157.6 Z" />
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
          <g transform={n.id === 'sohar' ? 'translate(-14 -4)' : 'translate(14 -4)'} textAnchor={n.id === 'sohar' ? 'end' : 'start'}>
            <text className="hm-name" y="0">{n.name}</text>
            <text className="hm-tag" y="13">{n.tag}</text>
          </g>
        </g>
      ))}
    </svg>
  );
}
