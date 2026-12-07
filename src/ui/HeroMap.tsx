// New hero visual for the "Mizan" identity: a stylised map of Oman with the
// candidate investment locations as a connected node network. Purely decorative,
// theme-aware through CSS variables; replaces the 3D plant render on the home hero.
// The coastline below is built from the real geography – the long Gulf-of-Oman/Arabian-Sea
// crescent plus the Musandam peninsula as a separate landmass to its north, cut off from
// the mainland by the UAE – rather than a free-hand shape, so the silhouette reads as Oman.
const NODES: { id: string; name: string; x: number; y: number; tag: string }[] = [
  { id: 'sohar', name: 'Sohar', x: 255, y: 117, tag: 'Free Zone' },
  { id: 'muscat', name: 'Muscat', x: 327.6, y: 147, tag: 'Capital' },
  { id: 'sur', name: 'Sur', x: 376, y: 188.2, tag: 'Coastal' },
  { id: 'duqm', name: 'Duqm', x: 296.8, y: 305, tag: 'SEZ' },
  { id: 'salalah', name: 'Salalah', x: 138.4, y: 410.2, tag: 'Free Zone' },
];
const HUB_X = 327.6;
const HUB_Y = 147;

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
          simplified from real coastline reference points (not traced from any existing map) */}
      <path
        className="hm-coast"
        fill="url(#hmLand)"
        d="M222.0 111.0 C228.2 108.7 240.3 111.3 255.0 117.0 C269.7 122.7 297.9 140.0 310.0 145.0 C322.1 150.0 321.0 145.3 327.6 147.0 C334.2 148.7 341.5 148.1 349.6 155.0 C357.7 161.9 369.0 182.2 376.0 188.2 C383.0 194.2 395.8 177.9 391.4 191.0 C387.0 204.1 365.4 248.0 349.6 267.0 C333.8 286.0 314.4 287.7 296.8 305.0 C279.2 322.3 266.0 353.3 244.0 371.0 C222.0 388.7 182.4 404.5 164.8 411.0 C147.2 417.5 148.7 407.9 138.4 410.2 C128.1 412.5 111.3 438.2 103.2 425.0 C95.1 411.8 77.5 366.7 90.0 331.0 C102.5 295.3 158.9 239.0 178.0 211.0 C197.1 183.0 197.8 176.3 204.4 163.0 C211.0 149.7 214.7 139.7 217.6 131.0 C220.5 122.3 215.8 113.3 222.0 111.0 Z
           M234.3 35.0 C237.2 34.7 239.1 41.3 239.6 45.0 C240.1 48.7 240.0 54.3 237.4 57.0 C234.8 59.7 226.8 62.7 224.2 61.0 C221.6 59.3 220.3 51.3 222.0 47.0 C223.7 42.7 231.4 35.3 234.3 35.0 Z"
      />

      {/* topographic contour lines, inset from the same coastline */}
      <g className="hm-contour">
        <path d="M226.7 134.2 L253.8 139.1 L313.3 163.7 L353.0 197.5 L365.6 199.8 L288.0 293.3 L179.8 380.2 L129.3 391.7 L190.6 216.2 L223.1 150.6" />
        <path d="M232.5 162.6 L252.3 166.2 L295.8 184.2 L324.9 208.9 L334.1 210.6 L277.3 279.0 L198.1 342.6 L161.2 351.0 L206.1 222.6 L229.8 174.6" />
        <path d="M237.7 188.4 L250.9 190.8 L279.9 202.8 L299.3 219.3 L305.4 220.4 L267.6 266.0 L214.8 308.4 L190.2 314.0 L220.1 228.4 L235.9 196.4" />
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
