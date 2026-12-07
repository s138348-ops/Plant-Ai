// New hero visual for the "Mizan" identity: a stylised map of Oman with the
// candidate investment locations as a connected node network. Purely decorative,
// theme-aware through CSS variables; replaces the 3D plant render on the home hero.
const NODES: { id: string; name: string; x: number; y: number; tag: string }[] = [
  { id: 'sohar', name: 'Sohar', x: 196, y: 150, tag: 'Free Zone' },
  { id: 'muscat', name: 'Muscat', x: 258, y: 196, tag: 'Capital' },
  { id: 'sur', name: 'Sur', x: 300, y: 250, tag: 'Coastal' },
  { id: 'duqm', name: 'Duqm', x: 250, y: 322, tag: 'SEZ' },
  { id: 'salalah', name: 'Salalah', x: 150, y: 398, tag: 'Free Zone' },
];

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

      {/* stylised Oman landmass (abstract, not a survey outline) */}
      <path
        className="hm-coast"
        fill="url(#hmLand)"
        d="M300 70 L330 74 L326 104 L352 120 L344 150 Q372 176 356 208 Q392 236 356 274 Q338 330 286 348 Q268 392 214 420 Q150 440 128 404 Q150 372 150 340 Q120 320 136 286 Q108 256 140 232 Q130 196 168 186 Q180 150 214 150 Q236 120 268 124 Q280 92 300 70 Z"
      />

      {/* topographic contour lines */}
      <g className="hm-contour">
        <path d="M250 150 Q300 190 300 250 Q290 320 232 356" />
        <path d="M212 168 Q278 200 282 268 Q278 338 210 374" />
        <path d="M184 206 Q244 228 252 288 Q250 346 198 388" />
      </g>

      {/* links from each location to the capital node */}
      <g className="hm-link">
        {NODES.filter((n) => n.id !== 'muscat').map((n) => (
          <line key={n.id} x1={n.x} y1={n.y} x2={258} y2={196} />
        ))}
      </g>

      {/* location markers */}
      {NODES.map((n, i) => (
        <g key={n.id} className={`hm-node${n.id === 'muscat' ? ' hub' : ''}`} transform={`translate(${n.x} ${n.y})`}>
          <circle className="hm-pulse" r="10" style={{ animationDelay: `${i * 0.5}s` }} />
          <circle className="hm-dot" r="5" />
          <g transform={n.x > 250 ? 'translate(14 -4)' : 'translate(-14 -4)'} textAnchor={n.x > 250 ? 'start' : 'end'}>
            <text className="hm-name" y="0">{n.name}</text>
            <text className="hm-tag" y="13">{n.tag}</text>
          </g>
        </g>
      ))}
    </svg>
  );
}
