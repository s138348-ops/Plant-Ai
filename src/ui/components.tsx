import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { CLASS_LABEL, source } from '../data/db';
import type { Provenance } from '../engine/types';
import { t } from '../lib/i18n';
import { useApp } from '../state';
import { groupOf } from '../nav';
import { Icon } from './icons';

export function Panel({ title, actions, children, flush, sub }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; flush?: boolean; sub?: ReactNode }) {
  return (
    <section className="panel">
      {(title || actions) && (
        <div className="panel-head">
          <div>
            <h3>{title}</h3>
            {sub && <div className="small muted">{sub}</div>}
          </div>
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      <div className={`panel-body${flush ? ' flush' : ''}`}>{children}</div>
    </section>
  );
}

function PageEyebrow() {
  const { page } = useApp();
  const g = groupOf(page);
  if (!g) return null;
  return (
    <div className="eyebrow">
      <span className="eyebrow-icon"><Icon name={page} size={16} /></span>
      {t(g.group)}
      <span className="eyebrow-hint hide-mobile">· {t(g.hint)}</span>
    </div>
  );
}

export function PageHead({ title, desc, actions }: { title: string; desc?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div className="page-head-text">
        <PageEyebrow />
        <h1>{t(title)}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function Kpi({ label, value, sub, tone, prov }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'good' | 'bad'; prov?: Provenance }) {
  return (
    <div className={`kpi ${tone ?? ''}`}>
      <div className="kpi-label">
        <span>{t(label)}</span>
        {prov && <ProvBadge prov={prov} compact />}
      </div>
      <div className="kpi-value">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

const SHORT: Record<string, string> = { official: 'Official', market: 'Market', reference: 'Reference', estimate: 'Estimate', ai: 'AI', user: 'Customer' };

export function ClassBadge({ cls }: { cls: string }) {
  return <span className={`badge ${cls}`}>{SHORT[cls] ?? cls}</span>;
}

/** Data-class badge with a provenance popover (source, URL, dates, confidence, basis). */
export function ProvBadge({ prov, compact }: { prov?: Provenance; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  if (!prov) return null;
  return (
    <span className="pop" ref={ref}>
      <button type="button" className={`badge ${prov.cls}`} onClick={() => setOpen((o) => !o)} title={CLASS_LABEL[prov.cls]}>
        {compact ? (SHORT[prov.cls] ?? prov.cls).slice(0, compact ? 3 : 20) : SHORT[prov.cls] ?? prov.cls}
      </button>
      {open && (
        <span className="pop-card" role="dialog">
          <h4>{CLASS_LABEL[prov.cls] ?? prov.cls}</h4>
          <div className="small">
            Confidence: <b>{prov.confidence}</b>
            {prov.dp && (
              <>
                {' '}
                · datapoint <span className="mono">{prov.dp}</span>
              </>
            )}
          </div>
          {prov.note && <p style={{ margin: '6px 0' }}>{prov.note}</p>}
          {prov.sources.length > 0 && (
            <ul className="clean">
              {prov.sources.map((s) => {
                if (/^https:\/\//.test(s))
                  return (
                    <li key={s}>
                      <a href={s} target="_blank" rel="noreferrer noopener">
                        {s.replace(/^https:\/\//, '').slice(0, 70)}
                      </a>
                    </li>
                  );
                const src = source(s);
                if (!src) return <li key={s}>{s}</li>;
                return (
                  <li key={s}>
                    <b>{src.publisher}</b>: {src.title}
                    {src.published && <span className="muted"> · published {src.published}</span>}
                    {src.retrieved && <span className="muted"> · retrieved {src.retrieved}</span>}
                    {src.url && /^https:\/\//.test(src.url) && (
                      <>
                        {' '}
                        <a href={src.url} target="_blank" rel="noreferrer noopener">
                          link
                        </a>
                      </>
                    )}
                    {src.retrievedInBuild === false && <div className="muted tiny">Cited from prior knowledge – not re-retrieved in this build.</div>}
                  </li>
                );
              })}
            </ul>
          )}
        </span>
      )}
    </span>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group">
      {options.map((o) => (
        <button key={o.v} type="button" className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button key={o.v} type="button" role="tab" aria-selected={o.v === value} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Calc({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="calc" open={open}>
      <summary>{title}</summary>
      <div className="calc-body">{children}</div>
    </details>
  );
}

export function Eq({ children }: { children: ReactNode }) {
  return <div className="eq">{children}</div>;
}

export function Note({ tone, children }: { tone?: 'warn' | 'bad' | 'good'; children: ReactNode }) {
  return <div className={`note ${tone ?? ''}`}>{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

/** Numeric input that commits on blur/Enter, so typing does not re-run the model on every keystroke. */
export function NumInput({ value, onCommit, step, min, max, overridden, ariaLabel, width }: { value: number; onCommit: (v: number) => void; step?: number; min?: number; max?: number; overridden?: boolean; ariaLabel?: string; width?: number }) {
  const [txt, setTxt] = useState(fmtIn(value));
  useEffect(() => {
    setTxt(fmtIn(value));
  }, [value]);
  const commit = () => {
    const v = Number(txt);
    if (Number.isFinite(v) && v !== value) onCommit(min !== undefined || max !== undefined ? Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v)) : v);
    else setTxt(fmtIn(value));
  };
  return (
    <input
      type="number"
      aria-label={ariaLabel}
      className={overridden ? 'overridden' : ''}
      value={txt}
      step={step ?? 'any'}
      style={width ? { width } : undefined}
      onChange={(e) => setTxt(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}
function fmtIn(v: number): string {
  if (!Number.isFinite(v)) return '';
  const a = Math.abs(v);
  return String(a !== 0 && a < 0.01 ? Number(v.toPrecision(4)) : Math.round(v * 10000) / 10000);
}

export function Bar({ value, max, color }: { value: number; max: number; color?: string }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="bar-cell">
      <i style={{ width: `${w}%`, background: color }} />
    </div>
  );
}

export function Spinner() {
  return <span className="spin" aria-label="working" />;
}

/** Keeps one failing page from taking down the whole app. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.err) this.setState({ err: null });
  }
  render() {
    if (this.state.err)
      return (
        <div className="note bad" style={{ maxWidth: 1320, margin: '0 auto' }}>
          This page could not be displayed: {this.state.err.message}. Other pages still work; please report the inputs that caused it.
        </div>
      );
    return this.props.children;
  }
}
