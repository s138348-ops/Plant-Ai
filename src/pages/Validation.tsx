import { useMemo } from 'react';
import { source } from '../data/db';
import { useApp } from '../state';
import { VALIDATION_CASES, caseProjectId, caseSpec, runValidationCase, type CaseResult, type CaseStatus } from '../engine/validation';
import { Note, PageHead, Panel } from '../ui/components';

const STATUS: Record<CaseStatus, { label: string; tone: string; hint: string }> = {
  match: { label: 'Matches', tone: 'good', hint: 'Within the agreement band for this kind of figure' },
  close: { label: 'Close', tone: 'info', hint: 'Within twice the band; the reason is given' },
  explained: { label: 'Differs – explained', tone: 'warn', hint: 'Outside the band for a known, stated reason (country, finance, scale)' },
};

const fmt = (v: number | null, unit: string) => {
  if (v === null || !Number.isFinite(v)) return '—';
  const d = unit === 'USD/kWh' || unit === 'USD/m³' ? 3 : Math.abs(v) < 10 ? 2 : 0;
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
};
const pct = (d: number | null) => (d === null ? '—' : `${d > 0 ? '+' : ''}${Math.round(d * 100)}%`);

/** Difference strip: −100 % … +100 %, the match band shaded, the platform result as a dot. */
function DiffStrip({ diff, band, status }: { diff: number | null; band: number; status: CaseStatus }) {
  const W = 220, H = 26, x = (d: number) => W / 2 + Math.max(-1, Math.min(1, d)) * (W / 2 - 6);
  return (
    <svg className="val-strip" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMinYMid meet" role="img" aria-label={`Difference ${pct(diff)}, match band ±${Math.round(band * 100)}%`}>
      <rect x={x(-band * 2)} y={8} width={x(band * 2) - x(-band * 2)} height={10} rx={5} className="val-band2" />
      <rect x={x(-band)} y={8} width={x(band) - x(-band)} height={10} rx={5} className="val-band" />
      <line x1={W / 2} x2={W / 2} y1={3} y2={23} className="val-zero" />
      {diff !== null && <circle cx={x(diff)} cy={13} r={6} className={`val-dot ${status}`} />}
    </svg>
  );
}

export default function Validation() {
  const { setSpec, go, dbVersions, projects } = useApp();
  const openCase = (c: (typeof VALIDATION_CASES)[number]) => { const saved = projects.find((p) => p.id === caseProjectId(c)); setSpec(saved ?? caseSpec(c)); go('dashboard'); };
  const results: CaseResult[] = useMemo(() => VALIDATION_CASES.map((c) => runValidationCase(c)), [dbVersions]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = results.flatMap((r) => r.rows);
  const n = (s: CaseStatus) => rows.filter((x) => x.status === s).length;
  return (
    <div className="page">
      <PageHead
        title="Checked against real projects"
        desc="Each case below is a real plant or a published benchmark. The platform runs it live, with the same engine and Omani data you use, and compares its answer with the published figure. Nothing is tuned to hit the benchmark. Every case is also kept under Saved projects (“Check case – …”), so you can open it, change any parameter and present it."
      />
      <div className="val-hero">
        <div className="val-score">
          <span className="val-big">{n('match') + n('close')}<small>/{rows.length}</small></span>
          <span className="val-cap">figures within range of the published value</span>
        </div>
        <ul className="val-legend">
          {(['match', 'close', 'explained'] as CaseStatus[]).map((s) => (
            <li key={s}><span className={`pill ${STATUS[s].tone}`}>{n(s)} {STATUS[s].label}</span><span className="small muted">{STATUS[s].hint}</span></li>
          ))}
        </ul>
      </div>

      <div className="val-grid">
        {results.map(({ c, rows: rs }) => (
          <Panel
            key={c.id}
            title={c.title}
            sub={<>{c.kind} · {c.where} · {c.year} · {c.capacityText}</>}
            actions={<button className="btn sm" onClick={() => openCase(c)}>Open saved case</button>}
          >
            {rs.map(({ m, value, diff, status }) => (
              <div className="val-row" key={m.label}>
                <div className="val-row-head">
                  <b>{m.label}</b>
                  <span className={`pill ${STATUS[status].tone}`}>{STATUS[status].label}</span>
                </div>
                <div className="val-nums">
                  <div><span className="val-k">Published</span><span className="val-v">{fmt(m.published, m.unit)} <small>{m.unit}</small></span></div>
                  <div><span className="val-k">This platform</span><span className="val-v strong">{fmt(value, m.unit)} <small>{m.unit}</small></span></div>
                  <div><span className="val-k">Difference</span><span className="val-v">{pct(diff)}</span></div>
                </div>
                <DiffStrip diff={diff} band={m.band} status={status} />
                <p className="tiny muted val-pub">{m.publishedText}</p>
                {m.why && <p className="small val-why">{m.why}</p>}
              </div>
            ))}
            <div className="val-src tiny">
              Source{c.sources.length > 1 ? 's' : ''}:{' '}
              {c.sources.map((id, i) => {
                const s = source(id);
                return (
                  <span key={id}>
                    {i > 0 && ' · '}
                    {s?.url ? <a href={s.url} target="_blank" rel="noreferrer noopener">{s.title}</a> : (s?.title ?? id)}
                    {s?.publisher ? <span className="muted"> ({s.publisher})</span> : null}
                  </span>
                );
              })}
            </div>
          </Panel>
        ))}
      </div>

      <Note>
        <b>How to read this.</b> Shaded bands show agreement: dark = match (±20–35% depending on the figure; AACE 18R-97 quotes study-level estimates at roughly −30% to +50%), light = close. A case outside the band is not hidden; the reason is written next to it. These are preliminary (study-level) checks, not a certified engineering or investment assessment.
      </Note>
    </div>
  );
}
