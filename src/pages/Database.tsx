import { Fragment, useMemo, useState } from 'react';
import { allDatapoints, CLASS_LABEL, DB_VERSION, freshness, history, LOCATIONS, source, type DpVersion } from '../data/db';
import { full } from '../lib/format';
import { useApp } from '../state';
import { ClassBadge, Note, PageHead, Panel } from '../ui/components';

const fmtV = (v: number, unit: string) => (unit === 'fraction' ? `${(v * 100).toFixed(v < 0.1 ? 2 : 1)}%` : `${full(v, Math.abs(v) < 10 && v % 1 ? 3 : v % 1 ? 2 : 0)} ${unit}`);

export default function Database() {
  const { dbVersions, setDbVersions } = useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [edit, setEdit] = useState<string | null>(null);
  const [form, setForm] = useState({ value: '', source: '', url: '', effective: '', note: '' });
  const dps = useMemo(() => allDatapoints(), [dbVersions]); // eslint-disable-line react-hooks/exhaustive-deps
  const cats = [...new Set(dps.map((d) => d.category))].sort();
  const list = dps.filter((d) => (!cat || d.category === cat) && (!q || `${d.id} ${d.label} ${d.notes ?? ''}`.toLowerCase().includes(q.toLowerCase())));
  const today = new Date();

  const saveVersion = (id: string) => {
    const cur = dps.find((d) => d.id === id)!;
    const v = Number(form.value);
    if (!Number.isFinite(v) || !form.source.trim()) return;
    const url = /^https:\/\//.test(form.url.trim()) ? form.url.trim() : '';
    const nv: DpVersion = { ...cur, value: v, cls: 'user', sources: url ? [url] : [], notes: `${form.source.trim()}${form.note ? ` – ${form.note}` : ''}`, method: `Updated by user from: ${form.source.trim()}`, effective: form.effective || undefined, verified: today.toISOString().slice(0, 10), versionDate: today.toISOString(), supersedes: `${cur.value}`, confidence: url ? 'medium' : 'low' };
    setDbVersions([...dbVersions, nv]);
    setEdit(null);
  };

  return (
    <div className="page">
      <PageHead title="Omani economic database" desc={`Structured, versioned store of Omani tax, utility, fuel, land, labour, macro, logistics and renewable data (${DB_VERSION}). Every value carries its source, dates, data class and confidence. New versions keep the history; projects re-calculate immediately.`} />
      <Panel title="Datapoints" actions={<><input type="search" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /><select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></>} flush>
        <div className="table-wrap" style={{ maxHeight: 620 }}>
          <table className="t compact">
            <thead><tr><th>Parameter</th><th className="num">Value</th><th className="num">Range</th><th>Class</th><th>Source</th><th>Effective</th><th>Freshness</th><th /></tr></thead>
            <tbody>
              {list.map((d) => {
                const f = freshness(d, today);
                const s = source(d.sources[0]);
                const hist = history(d.id);
                return (
                  <Fragment key={d.id}>
                    <tr>
                      <td>{d.label}<div className="tiny muted mono">{d.id} · {d.category}{d.appliesTo ? ` · ${d.appliesTo}` : ''}</div></td>
                      <td className="num">{fmtV(d.value, d.unit)}</td>
                      <td className="num small">{d.low !== undefined ? `${fmtV(d.low, d.unit)} – ${fmtV(d.high!, d.unit)}` : ''}</td>
                      <td><ClassBadge cls={d.cls} /></td>
                      <td className="small">{d.sources[0]?.startsWith('https://') ? <a href={d.sources[0]} target="_blank" rel="noreferrer noopener">user source</a> : s ? (s.url ? <a href={s.url} target="_blank" rel="noreferrer noopener">{s.publisher}</a> : s.publisher) : d.sources.join(', ')}<div className="tiny muted">{d.notes?.slice(0, 120)}</div></td>
                      <td className="small">{d.effective ?? '—'}</td>
                      <td><span className={`badge ${f.status}`} title={`Verified ${d.verified}; re-check every ${f.limit} days`}>{f.status} · {f.ageDays} d</span></td>
                      <td><button className="btn sm ghost" onClick={() => { setEdit(edit === d.id ? null : d.id); setForm({ value: String(d.value), source: '', url: '', effective: '', note: '' }); }}>{hist.length > 1 ? `v${hist.length}` : 'Update'}</button></td>
                    </tr>
                    {edit === d.id && (
                      <tr key={d.id + '_e'}><td colSpan={8} style={{ background: 'var(--panel-2)' }}>
                        <div className="grid g4">
                          <div className="field"><label>New value ({d.unit})</label><input type="number" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></div>
                          <div className="field"><label>Source (publisher & document) *</label><input type="text" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} /></div>
                          <div className="field"><label>URL (https)</label><input type="text" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></div>
                          <div className="field"><label>Effective date</label><input type="text" placeholder="YYYY-MM-DD" value={form.effective} onChange={(e) => setForm({ ...form, effective: e.target.value })} /></div>
                        </div>
                        <div className="row" style={{ marginTop: 8 }}><button className="btn sm primary" disabled={!form.source.trim()} onClick={() => saveVersion(d.id)}>Save new version</button><span className="tiny muted">Stored as class “Customer-provided”. Previous versions are kept below.</span></div>
                        {hist.length > 1 && <table className="t compact" style={{ marginTop: 8 }}><thead><tr><th>Version</th><th className="num">Value</th><th>Class</th><th>Source / note</th><th>Verified</th></tr></thead><tbody>{hist.map((h, k) => <tr key={k}><td>v{k + 1}</td><td className="num">{fmtV(h.value, h.unit)}</td><td><ClassBadge cls={h.cls} /></td><td className="small">{h.notes?.slice(0, 140)}</td><td className="small">{h.verified}</td></tr>)}</tbody></table>}
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      {dbVersions.length > 0 && <Note>{dbVersions.length} user update(s) layered on the base database. <button className="btn sm ghost" onClick={() => setDbVersions([])}>Revert all to base database</button></Note>}
      <Panel title="Locations" flush>
        <div className="table-wrap">
          <table className="t compact">
            <thead><tr><th>Location</th><th>Type / authority</th><th className="num">Tax holiday</th><th>Customs</th><th>VAT</th><th>Gas</th><th className="num">PV yield</th><th>Omanisation</th></tr></thead>
            <tbody>{LOCATIONS.map((l) => <tr key={l.id}><td>{l.name}</td><td className="small">{l.zoneType} · {l.authority}</td><td className="num">{l.taxHolidayYears} yr</td><td>{l.customsExempt ? 'exempt' : 'standard'}</td><td>{l.vatZeroRated ? 'zero-rated' : 'standard'}</td><td>{l.gas ? '✓' : '—'}</td><td className="num">{l.pvYield}</td><td className="small">{l.omanisation}</td></tr>)}</tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Data classes">
        <div className="row">{Object.entries(CLASS_LABEL).map(([k, v]) => <span key={k} className="row" style={{ gap: 4 }}><ClassBadge cls={k} /> <span className="small">{v}</span></span>)}</div>
      </Panel>
    </div>
  );
}
