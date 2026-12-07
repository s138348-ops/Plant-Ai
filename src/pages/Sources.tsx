import { useMemo } from 'react';
import { allDatapoints, freshness, SOURCES } from '../data/db';
import { useApp } from '../state';
import { ResearchBox } from '../ui/ResearchBox';
import { Kpi, Note, PageHead, Panel } from '../ui/components';

export default function Sources() {
  const { ai, dbVersions } = useApp();
  const dps = useMemo(() => allDatapoints(), [dbVersions]); // eslint-disable-line react-hooks/exhaustive-deps
  const used = (id: string) => dps.filter((d) => d.sources.includes(id)).length;
  const f = dps.map((d) => freshness(d));
  const counts = { fresh: f.filter((x) => x.status === 'fresh').length, due: f.filter((x) => x.status === 'due').length, stale: f.filter((x) => x.status === 'stale').length };
  const byCls = dps.reduce<Record<string, number>>((m, d) => ({ ...m, [d.cls]: (m[d.cls] ?? 0) + 1 }), {});
  return (
    <div className="page">
      <PageHead title="Sources & verification" desc="Every source used by the database, when it was retrieved, and how many values depend on it. Freshness rules flag values due for re-verification." />
      <div className="kpis">
        <Kpi label="Sources" value={SOURCES.length} sub={`${SOURCES.filter((s) => s.retrievedInBuild).length} retrieved during this build`} />
        <Kpi label="Datapoints" value={dps.length} sub={Object.entries(byCls).map(([k, v]) => `${k} ${v}`).join(' · ')} />
        <Kpi label="Fresh" value={counts.fresh} tone="good" />
        <Kpi label="Due for re-check" value={counts.due} />
        <Kpi label="Stale" value={counts.stale} tone={counts.stale ? 'bad' : undefined} />
        <Kpi label="Live research" value={ai?.research ? 'available' : 'unavailable'} sub={ai?.mode ?? ''} />
      </div>
      <Note>
        <b>How updates work.</b> (1) The repository includes <span className="mono">scripts/check-sources.mjs</span>, which fetches every source URL, records HTTP status and a content hash, and flags changed or unreachable pages (run weekly by a GitHub Action). (2) Users add new versions of any value on the Database page; old versions are kept. (3) With the server and an API key, the research engine searches the web and returns cited candidate values for review. Nothing updates the database silently.
      </Note>
      <Panel title="Source register" flush>
        <div className="table-wrap" style={{ maxHeight: 640 }}>
          <table className="t compact">
            <thead><tr><th>Source</th><th>Publisher</th><th>Type</th><th>Published</th><th>Retrieved</th><th className="num">Values</th><th>Status</th></tr></thead>
            <tbody>
              {SOURCES.map((s) => (
                <tr key={s.id}>
                  <td>{s.url ? <a href={s.url} target="_blank" rel="noreferrer noopener">{s.title}</a> : s.title}<div className="tiny muted">{s.notes}</div></td>
                  <td className="small">{s.publisher}</td>
                  <td className="small">{s.kind}</td>
                  <td className="small">{s.published ?? '—'}</td>
                  <td className="small">{s.retrieved}</td>
                  <td className="num">{used(s.id)}</td>
                  <td>{s.retrievedInBuild ? <span className="pill good">retrieved</span> : <span className="pill warn" title="Cited from prior knowledge or the page could not be fetched; verify manually">not re-retrieved</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <ResearchBox title="Research engine" defaultQuery="Current APSR Cost Reflective Tariff for industrial electricity in Oman (baisa/kWh)" context="Oman Project Feasibility Calculator database verification" />
      <Panel title="Known data conflicts (require confirmation)">
        <ul className="small">
          <li>Zone corporate tax holidays: zone websites advertise up to 25–30 years (legacy regimes); RD 38/2025 (EY alert) sets 10 years for new enterprises. The engine uses 10 years.</li>
          <li>Customs duty: PwC states 5% CET on most goods; trade.gov says “generally 5%, up to 10% or more” for some items. The engine uses 5% on non-GCC imports.</li>
          <li>Employer social insurance for Omani staff: 14.5% (older guides) vs 15.5% incl. job-security fund (Social Protection Law). The engine uses 15.5%.</li>
          <li>No published general industrial gas tariff. The engine uses USD 5.41/MMBtu, the 2026 price in the IGC–OMIFCO agreement (5.25 base + 3%/yr), with 7.1 (OMIFCO expansion study) as the upper bound; IGC says pricing is moving to value-based contracts.</li>
          <li>Zone Omanisation targets vary by sector and licence; values shown are indicative.</li>
        </ul>
      </Panel>
    </div>
  );
}
