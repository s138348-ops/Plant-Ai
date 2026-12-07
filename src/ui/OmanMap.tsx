import map from '../data/oman-map.json';
import type { Location } from '../data/db';

const { width: W, height: H, bbox } = map;
export const project = (lon: number, lat: number) => ({ x: ((lon - bbox.lon0) / (bbox.lon1 - bbox.lon0)) * W, y: ((bbox.lat1 - lat) / (bbox.lat1 - bbox.lat0)) * H });

export function OmanMap({ points, selected, onSelect }: { points: { loc: Location; score?: number; rank?: number; tone?: 'good' | 'bad' | 'neutral' }[]; selected?: string; onSelect?: (id: string) => void }) {
  return (
    <div className="map">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Map of Oman with candidate locations">
        <rect className="sea" width={W} height={H} />
        {map.neighbours.map((n) => (
          <path key={n.name} className="land" d={n.d} />
        ))}
        <path className="oman" d={map.oman} />
        {points.map(({ loc, score, rank, tone }) => {
          const p = project(loc.lon, loc.lat);
          const r = 5 + (score ?? 50) / 14;
          const sel = loc.id === selected;
          const fill = tone === 'bad' ? 'var(--chart-5)' : tone === 'good' ? 'var(--chart-3)' : 'var(--chart-1)';
          return (
            <g key={loc.id} style={{ cursor: onSelect ? 'pointer' : 'default' }} onClick={() => onSelect?.(loc.id)}>
              <title>{`${loc.name}${score !== undefined ? ` – score ${score.toFixed(0)}/100` : ''}${rank ? ` (rank ${rank})` : ''}`}</title>
              <circle cx={p.x} cy={p.y} r={r + 6} fill="transparent" />
              <circle cx={p.x} cy={p.y} r={r} fill={fill} fillOpacity={0.85} stroke={sel ? 'var(--text)' : 'var(--panel)'} strokeWidth={sel ? 2.5 : 1.5} />
              {rank !== undefined && rank <= 14 && (
                <text x={p.x} y={p.y + 3.5} fontSize={9.5} textAnchor="middle" fill="#fff" fontWeight={700} pointerEvents="none">
                  {rank}
                </text>
              )}
              {(sel || rank === undefined || rank <= 5) && <text x={p.x + r + 4} y={p.y + 4} fontSize={11} fill="var(--text)" stroke="var(--panel)" strokeWidth={3} paintOrder="stroke" pointerEvents="none">
                {loc.name.replace(/ \(.*\)/, '')}
              </text>}
            </g>
          );
        })}
      </svg>
      <div className="tiny muted">Base map: {map.source}. Equirectangular projection.</div>
    </div>
  );
}
