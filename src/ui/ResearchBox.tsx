import { useState } from 'react';
import { research, type ResearchResult } from '../ai/client';
import { useApp } from '../state';
import { Note, Panel, Spinner } from './components';

/** Live web research (server mode). Findings carry source, URL, dates and a URL-verification flag;
 *  the user decides whether to apply a value, which is then stored as an AI value with its URL. */
export function ResearchBox({ title, defaultQuery, context, targetKey, targetLabel }: { title: string; defaultQuery: string; context: string; targetKey?: string; targetLabel?: string }) {
  const { ai, setOverride } = useApp();
  const [q, setQ] = useState(defaultQuery);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<ResearchResult | null>(null);
  const [err, setErr] = useState('');
  const available = ai?.research;
  const run = async () => {
    setBusy(true);
    setErr('');
    setRes(null);
    try {
      setRes(await research(q, context));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title={title} sub={available ? 'Searches the web with Claude and returns cited values. Web content is treated as untrusted data.' : 'Live web research needs the project server with an API key (not available in the Artifact viewer, which has no internet access).'}>
      <div className="stack">
        <div className="row">
          <input type="text" style={{ flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} disabled={!available} />
          <button className="btn" disabled={!available || busy || !q.trim()} onClick={run}>
            {busy ? <Spinner /> : null} Research
          </button>
        </div>
        {err && <Note tone="bad">{err}</Note>}
        {res && (
          <div className="stack">
            <div className="small">{res.summary}</div>
            {res.findings.length === 0 ? (
              <div className="small muted">No citable value found.</div>
            ) : (
              <div className="table-wrap">
                <table className="t compact">
                  <thead>
                    <tr>
                      <th className="num">Value</th>
                      <th>Source</th>
                      <th>Dates</th>
                      <th>Quote</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {res.findings.map((f, k) => (
                      <tr key={k}>
                        <td className="num">
                          {f.value} <span className="muted tiny">{f.unit}</span>
                          <div className="tiny muted">{f.original}</div>
                        </td>
                        <td className="small">
                          <a href={f.url} target="_blank" rel="noreferrer noopener">
                            {f.publisher || f.sourceTitle || f.url}
                          </a>
                          <div className="tiny">
                            <span className={`badge ${f.classification}`}>{f.classification}</span> {f.confidence} confidence {f.urlVerified ? '· URL seen in search results' : <b style={{ color: 'var(--warn)' }}>· URL not confirmed by search tool</b>}
                          </div>
                        </td>
                        <td className="tiny">
                          {f.published && <>pub. {f.published}</>}
                          {f.effective && <> · eff. {f.effective}</>}
                          <div className="muted">retrieved {res.retrieved.slice(0, 10)}</div>
                        </td>
                        <td className="tiny" style={{ maxWidth: 280 }}>
                          “{f.quote}”
                        </td>
                        <td>
                          {targetKey && (
                            <button
                              className="btn sm"
                              title={`Apply to ${targetLabel}. Check the unit first.`}
                              onClick={() => setOverride(targetKey, f.value, 'ai', { note: `Web research: ${f.publisher} – ${f.sourceTitle} (${f.published ?? 'undated'}), retrieved ${res.retrieved.slice(0, 10)}. “${f.quote.slice(0, 160)}”`, sources: [f.url], confidence: f.confidence })}
                            >
                              Apply
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="tiny muted">Applied values are labelled AI (web-retrieved, not independently verified) until you confirm them. Check units before applying (target: {targetLabel}).</div>
          </div>
        )}
      </div>
    </Panel>
  );
}
