import { useEffect, useRef, useState } from 'react';
import { assistantSystem, assistantTools, resultsDigest } from '../ai/agents';
import { ask } from '../ai/client';
import { t } from '../lib/i18n';
import { useProject } from '../state';
import { Note, PageHead, Panel, Spinner } from '../ui/components';

interface Msg { role: 'user' | 'assistant' | 'tool'; content: string }

const SUGGEST = [
  'Why is the NPV positive or negative? What drives it?',
  'What happens if the selling price falls by 10% and capex rises by 20%?',
  'Which Omani location is best for this project and why?',
  'Which inputs are the least reliable and how should I verify them?',
  'Explain the tax treatment applied to this project.',
];

export default function Assistant() {
  const { spec, analysis, ai } = useProject();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [box, setBox] = useState('');
  const [busy, setBusy] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  const specRef = useRef(spec);
  specRef.current = spec;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [msgs]);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setBox('');
    const history = msgs.filter((m) => m.role !== 'tool').map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));
    setMsgs((m) => [...m, { role: 'user', content: q }, { role: 'assistant', content: '' }]);
    setBusy(true);
    ctl.current = new AbortController();
    const tools = assistantTools(() => specRef.current).map((tl) => ({
      ...tl,
      execute: async (inp: Record<string, unknown>) => {
        setMsgs((m) => [...m.slice(0, -1), { role: 'tool', content: `→ ${tl.name}(${JSON.stringify(inp).slice(0, 80)})` }, m[m.length - 1]]);
        return tl.execute(inp);
      },
    }));
    try {
      const out = await ask(q, {
        system: assistantSystem(specRef.current, 'AI project assistant'),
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

  const offline = ai?.mode === 'offline';
  return (
    <div className="page">
      <PageHead title="AI project assistant" desc="Ask questions about this project. The assistant reads results from the deterministic engine through tools (it never does its own NPV arithmetic) and can run what-if scenarios and location comparisons." />
      {offline && <Note tone="warn">{ai?.detail}</Note>}
      <Panel title={t('Ask the assistant')} sub={ai?.detail}>
        <div className="stack">
          <div className="chat" aria-live="polite">
            {msgs.length === 0 && <div className="small muted">Try one of the suggestions below.</div>}
            {msgs.map((m, k) => (
              <div key={k} className={`msg ${m.role}`}>
                {m.content || (busy && k === msgs.length - 1 ? 'Thinking…' : '')}
              </div>
            ))}
            <div ref={end} />
          </div>
          <div className="row">
            {SUGGEST.map((s) => (
              <button key={s} className="btn sm ghost" disabled={busy || offline} onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              send(box);
            }}
          >
            <input type="text" style={{ flex: 1 }} value={box} onChange={(e) => setBox(e.target.value)} placeholder="Ask about costs, risks, locations, tax…" disabled={offline} />
            {busy ? (
              <button type="button" className="btn" onClick={() => ctl.current?.abort()}>
                <Spinner /> Stop
              </button>
            ) : (
              <button className="btn primary" disabled={offline || !box.trim()}>
                {t('Send')}
              </button>
            )}
          </form>
          <div className="tiny muted">Answers are AI-generated and may contain errors. Numbers quoted come from the engine via tool calls; verify before relying on them.</div>
        </div>
      </Panel>
      {offline && (
        <Panel title="Engine summary (no AI)">
          <pre className="eq">{resultsDigest(analysis)}</pre>
        </Panel>
      )}
    </div>
  );
}
