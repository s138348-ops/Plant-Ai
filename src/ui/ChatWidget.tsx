// Floating assistant available on every page. With Claude available it answers using tools: the cited
// Omani database, a trusted-domain web search (server mode) and the project engine. Without AI it falls
// back to a keyword search of the cited database, so a question never goes unanswered silently.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { assistantSystem, assistantTools, searchDatabase } from '../ai/agents';
import { ask } from '../ai/client';
import { useApp } from '../state';
import AssistantAvatar from './AssistantAvatar';
import { Spinner } from './components';

interface Msg { role: 'user' | 'assistant' | 'tool'; content: string }

const TOOL_LABEL: Record<string, string> = {
  search_oman_database: 'Searching the cited Omani database',
  search_trusted_web: 'Searching trusted Omani sources on the internet',
  get_results: 'Reading your project results',
  explain_input: 'Looking up an input and its source',
  run_scenario: 'Running a what-if scenario',
  compare_locations: 'Comparing Omani locations',
  location_facts: 'Reading location facts',
};

/** Renders text with https links made clickable; everything else stays plain text. */
function linkify(text: string): ReactNode[] {
  const parts = text.split(/(https:\/\/[^\s)\]]+)/g);
  return parts.map((p, k) =>
    /^https:\/\//.test(p) ? (
      <a key={k} href={p} target="_blank" rel="noreferrer noopener">
        {p.replace(/^https:\/\/(www\.)?/, '').slice(0, 60)}
      </a>
    ) : (
      <span key={k}>{p}</span>
    ),
  );
}

function offlineAnswer(q: string, a?: any): string {
  if (a && /result|explain|npv|irr|payback|feasib|profit|decision|worth|my project|summary/i.test(q)) {
    const k = a.result.kpis;
    const f = (n: number) => Math.round(n).toLocaleString('en-US');
    return `Your project “${a.built.template.name}” at ${a.built.location.name}: total investment ${f(k.tci)} OMR, NPV ${f(k.npv)} OMR, IRR ${(k.irr * 100).toFixed(1)}%. Decision: ${a.decision.cls}. ${k.npv >= 0 ? 'A positive NPV means the project earns more than its cost of capital.' : 'A negative NPV means the project does not yet earn its cost of capital – try a better location, a higher price or lower costs.'} Open the Decision dashboard for the full breakdown.`;
  }
  const r = searchDatabase(q, 6);
  if (!r.datapoints.length && !r.locations.length) return 'AI is not connected, and the cited database has no entry matching these words. Try other keywords (for example “electricity tariff”, “VAT”, “salary”, “work permit”, “Duqm land rent”, “foreign ownership”), or open the Guide & glossary page.';
  const lines = r.datapoints.map((d) => `• ${d.label}: ${d.value} ${d.unit} (${d.dataClass}, verified ${d.verified}) – ${d.sources.map((s) => `${s.publisher}${s.url ? ' ' + s.url : ''}`).join('; ')}`);
  for (const l of r.locations) lines.push(`• ${l.name}: ${l.zoneType}, ${l.authority}; tax holiday ${l.taxHolidayYears} yr; customs ${l.customsExempt ? 'exempt' : 'payable'}; ${l.portKm} km to ${l.port}.`);
  return `AI is not connected, so here are the matching entries from the cited Omani database:\n${lines.join('\n')}`;
}

export default function ChatWidget() {
  const { spec, ai, page, analysis } = useApp();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [box, setBox] = useState('');
  const [busy, setBusy] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  const specRef = useRef(spec);
  specRef.current = spec;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [msgs, open]);

  const offline = !ai || ai.mode === 'offline';
  const suggestions = spec
    ? ['Explain my result in simple words', 'What is the current industrial electricity tariff in Oman?', 'Which location gives the best NPV for my project?', 'What happens if my selling price falls 10%?']
    : ['How do I start a feasibility study here?', 'What taxes will an investor pay in Oman?', 'What salaries do workers earn in Oman?', 'How much is land rent in Duqm?', 'What do expat work permits cost?'];

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setBox('');
    if (offline) {
      setMsgs((m) => [...m, { role: 'user', content: q }, { role: 'assistant', content: offlineAnswer(q, analysis) }]);
      return;
    }
    const history = msgs.filter((m) => m.role !== 'tool').map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));
    setMsgs((m) => [...m, { role: 'user', content: q }, { role: 'assistant', content: '' }]);
    setBusy(true);
    ctl.current = new AbortController();
    const tools = assistantTools(() => specRef.current).map((tl) => ({
      ...tl,
      execute: async (inp: Record<string, unknown>) => {
        setMsgs((m) => [...m.slice(0, -1), { role: 'tool', content: `${TOOL_LABEL[tl.name] ?? tl.name}…` }, m[m.length - 1]]);
        try {
          return await tl.execute(inp);
        } catch (e) {
          return { error: (e as Error).message };
        }
      },
    }));
    try {
      const out = await ask(q, {
        system: assistantSystem(specRef.current, page),
        history: history.slice(-12),
        tools,
        signal: ctl.current.signal,
        onText: (txt) => setMsgs((m) => [...m.slice(0, -1), { role: 'assistant', content: txt }]),
      });
      setMsgs((m) => [...m.slice(0, -1), { role: 'assistant', content: out }]);
    } catch (e) {
      const err = e as Error & { partial?: string };
      setMsgs((m) => [...m.slice(0, -1), { role: 'assistant', content: (err.partial ? err.partial + '\n\n' : '') + `⚠ ${err.message}` }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {open && (
        <div className="chat-panel" role="dialog" aria-label="Assistant">
          <header>
            <b style={{ flex: 1 }}>Ask the assistant</b>
            <span className={`pill ${offline ? '' : 'good'}`} title={ai?.detail}>
              {offline ? 'database only' : ai?.research ? 'AI + trusted web' : 'AI + database'}
            </span>
            <button className="btn sm ghost" onClick={() => setMsgs([])} disabled={busy || !msgs.length} title="Clear the conversation">
              Clear
            </button>
            <button className="btn sm ghost" onClick={() => setOpen(false)} aria-label="Close">
              ✕
            </button>
          </header>
          <div className="chat-body" aria-live="polite">
            {msgs.length === 0 && (
              <div className="small muted">
                Ask anything about your project, Omani regulations, tariffs, taxes, incentives or the economics terms used here. Answers cite their sources.
                {!offline && !ai?.research && ' Internet search is available when the platform runs on its project server; here the assistant uses the cited Omani database and your project results.'}
              </div>
            )}
            {msgs.map((m, k) => (
              <div key={k} className={`msg ${m.role}`}>
                {m.role === 'assistant' ? linkify(m.content || (busy && k === msgs.length - 1 ? 'Thinking…' : '')) : m.content}
              </div>
            ))}
            <div ref={end} />
          </div>
          <footer>
            {msgs.length === 0 && (
              <div className="row">
                {suggestions.map((s) => (
                  <button key={s} className="btn sm ghost" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            <form
              className="row"
              style={{ flexWrap: 'nowrap' }}
              onSubmit={(e) => {
                e.preventDefault();
                send(box);
              }}
            >
              <input id="chat-input" type="text" value={box} onChange={(e) => setBox(e.target.value)} placeholder="Type a question…" aria-label="Question" />
              {busy ? (
                <button type="button" className="btn" onClick={() => ctl.current?.abort()}>
                  <Spinner /> Stop
                </button>
              ) : (
                <button className="btn primary" disabled={!box.trim()}>
                  Send
                </button>
              )}
            </form>
            <div className="tiny muted">AI answers can contain mistakes – check the cited source before relying on a value.{ai?.provider === 'gemini' && ' Answered by Google Gemini (free tier): Google may use questions to improve its products, so do not type confidential information.'}</div>
          </footer>
        </div>
      )}
      {!open && <div className="chat-fab-bubble" aria-hidden="true">Ask me for help</div>}
      <button className="chat-fab" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? 'Close assistant' : 'Ask me for help'}>
        {open ? <span className="chat-fab-close">✕</span> : <AssistantAvatar size={48} />}
      </button>
    </>
  );
}
