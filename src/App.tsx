import { lazy, Suspense, useState, type ComponentType } from 'react';
import { t } from './lib/i18n';
import { useApp, type PageId } from './state';
import { showcaseAmmonia } from './data/showcase';
import { ErrorBoundary, Spinner } from './ui/components';
import { LogoLockup, LogoMark } from './ui/Logo';
import { Icon } from './ui/icons';
import { NAV, JOURNEY, groupOf, itemOf, journeyStep } from './nav';
import { decisionTone } from './pages/Dashboard';
import { omr } from './lib/format';
import ChatWidget from './ui/ChatWidget';

const page = (f: () => Promise<{ default: ComponentType }>) => lazy(f);
const PAGES: Record<PageId, ComponentType> = {
  home: page(() => import('./pages/Home')),
  guide: page(() => import('./pages/Guide')),
  assistant: page(() => import('./pages/Assistant')),
  dashboard: page(() => import('./pages/Dashboard')),
  market: page(() => import('./pages/Market')),
  technical: page(() => import('./pages/Technical')),
  pfd: page(() => import('./pages/Pfd')),
  layout: page(() => import('./pages/Layout')),
  locations: page(() => import('./pages/Locations')),
  renewable: page(() => import('./pages/Renewable')),
  capex: page(() => import('./pages/Capex')),
  opex: page(() => import('./pages/Opex')),
  financial: page(() => import('./pages/Financial')),
  tax: page(() => import('./pages/Tax')),
  sensitivity: page(() => import('./pages/Sensitivity')),
  recommendations: page(() => import('./pages/Recommendations')),
  database: page(() => import('./pages/Database')),
  sources: page(() => import('./pages/Sources')),
  validation: page(() => import('./pages/Validation')),
  reports: page(() => import('./pages/Reports')),
  saved: page(() => import('./pages/Saved')),
  settings: page(() => import('./pages/Settings')),
};

export { NAV } from './nav';

const TABS = ['home', 'dashboard', 'financial', 'reports'] as const;

export default function App() {
  const { page, go, spec, setSpec, analysis, analysisError, lang, setLang, theme, setTheme, ai, saved, stale } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const item = itemOf(page);
  const blocked = item.needsProject && (!spec || !analysis);
  const Page = blocked ? PAGES.home : PAGES[page];
  const shown = blocked ? 'home' : page;
  const group = groupOf(shown);
  const step = journeyStep(shown, !!spec);
  const stepIdx = JOURNEY.findIndex((j) => j.key === step);
  const open = (id: typeof page, anchor?: string) => {
    go(id);
    setMobileOpen(false);
    if (anchor) setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
    else document.querySelector('.content')?.scrollTo({ top: 0 });
  };
  // Every section is reachable: opening one that needs a project while none is loaded
  // drops in the green-ammonia demo first, so no tab is ever a dead end.
  const openGuarded = (id: typeof page, anchor?: string) => {
    if (itemOf(id).needsProject && !spec) setSpec(showcaseAmmonia());
    open(id, anchor);
  };
  return (
    <div className={`app${mobileOpen ? ' mobile-open' : ''}`}>
      <aside className="sidebar" aria-label="Navigation">
        <div className="brand">
          {lang === 'ar' ? (
            <>
              <LogoMark size={40} />
              <div className="brand-text">
                <div className="brand-name">{t('Oman Project Feasibility Calculator')}</div>
                <div className="brand-sub">{t('AI techno-economic assessment')}</div>
              </div>
            </>
          ) : (
            <LogoLockup size={40} sub={t('AI techno-economic assessment')} />
          )}
          <button className="side-close show-mobile" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>
        {spec && analysis ? (
          <button className="side-project" onClick={() => open('dashboard')}>
            <span className="side-project-label">{t('Current project')}</span>
            <span className="side-project-name">{spec.name}</span>
            <span className="side-project-meta">
              <span className={`verdict-dot ${decisionTone(analysis.decision.cls)}`} />
              {analysis.decision.cls}
            </span>
            <span className="side-project-npv">NPV {omr(analysis.result.kpis.npv)} OMR</span>
          </button>
        ) : (
          <button className="side-project empty" onClick={() => open('home')}>
            <span className="side-project-label">{t('No project open')}</span>
            <span className="side-project-name">{t('Start with your idea')} →</span>
          </button>
        )}
        <nav className="nav">
          {NAV.map((g) => (
            <div key={g.group} className="nav-section">
              <div className="nav-group" title={t(g.hint)}>{t(g.group)}</div>
              {g.items.map((it) => (
                <button
                  key={it.id}
                  className={shown === it.id ? 'active' : ''}
                  title={it.needsProject && !spec ? `${t(it.label)} — opens the demo project` : t(it.label)}
                  aria-current={shown === it.id ? 'page' : undefined}
                  onClick={() => openGuarded(it.id)}
                >
                  <span className="nav-tile"><Icon name={it.id} size={16} /></span>
                  <span className="nav-label">{t(it.label)}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">{t('Preliminary decision support – not an investment guarantee or approved engineering design.')}</div>
      </aside>
      <div className="scrim" onClick={() => setMobileOpen(false)} />
      <main className="main">
        <header className="topbar">
          <button className="icon-btn show-mobile" onClick={() => setMobileOpen((o) => !o)} aria-label="Menu">
            <Icon name="menu" />
          </button>
          <span className="show-mobile topbar-mark"><LogoMark size={30} /></span>
          <button className="desk-brand hide-mobile" onClick={() => open('home')} aria-label={t('Oman Project Feasibility Calculator')}>
            <LogoMark size={34} />
            <span className="desk-brand-name">{t('Oman Project Feasibility Calculator')}</span>
          </button>
          <nav className="rail hide-mobile" aria-label="Sections">
            {NAV.map((g) => {
              const target = g.items.find((it) => !(it.needsProject && !spec)) ?? g.items[0];
              const on = group?.group === g.group;
              return (
                <button key={g.group} className={on ? 'on' : ''} title={t(g.hint)} aria-current={on ? 'true' : undefined} onClick={() => openGuarded(target.id)}>
                  {t(g.group)}
                </button>
              );
            })}
          </nav>
          <div className="crumbs">
            {group && <span className="crumb-group hide-mobile">{t(group.group)}</span>}
            {group && <span className="crumb-sep hide-mobile">/</span>}
            <span className="title">{spec ? spec.name : t('Oman Project Feasibility Calculator')}</span>
          </div>
          {spec && <span className="pill hide-mobile">{stale ? 'Recalculating…' : saved ? t('Saved') : 'Saving…'}</span>}
          <div className="spacer" />
          {ai && (
            <span className={`pill ${ai.mode === 'offline' ? '' : 'good'} hide-mobile`} title={ai.detail}>
              {ai.mode === 'artifact' ? 'AI: Claude (viewer)' : ai.mode === 'server' ? (ai.provider === 'gemini' ? 'AI: Gemini (live)' : 'AI: Claude API') : 'Offline mode · cited data'}
            </span>
          )}
          <div className="topbar-controls">
            <button type="button" className="tc-lang" onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} aria-label={t('Language')} title={t('Language')}>
              <Icon name="globe" size={14} />
              <span>{lang === 'en' ? 'EN' : 'ع'}</span>
            </button>
            <div className="tc-theme" role="group" aria-label={t('Theme')}>
              {([
                { v: 'light' as const, icon: 'sun' as const },
                { v: 'system' as const, icon: 'auto' as const },
                { v: 'dark' as const, icon: 'moon' as const },
              ]).map((o) => (
                <button key={o.v} type="button" className={theme === o.v ? 'on' : ''} aria-label={o.v} aria-pressed={theme === o.v} onClick={() => setTheme(o.v)}>
                  <Icon name={o.icon} size={13} />
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className="subnav hide-mobile">
          <div className="subnav-items" role="tablist" aria-label={group ? t(group.group) : undefined}>
            {group?.items.map((it) => (
              <button key={it.id} role="tab" aria-selected={shown === it.id} className={shown === it.id ? 'on' : ''} title={it.needsProject && !spec ? `${t(it.label)} — opens the demo project` : t(it.label)} onClick={() => openGuarded(it.id)}>
                <Icon name={it.id} size={15} />
                <span>{t(it.label)}</span>
              </button>
            ))}
          </div>
          {spec && analysis ? (
            <button className="proj-chip" onClick={() => open('dashboard')} title={spec.name}>
              <span className={`verdict-dot ${decisionTone(analysis.decision.cls)}`} />
              <span className="proj-chip-name">{spec.name}</span>
              <span className="proj-chip-npv">NPV {omr(analysis.result.kpis.npv)} OMR</span>
            </button>
          ) : (
            <button className="proj-chip empty" onClick={() => open('home')}>{t('Start with your idea')} →</button>
          )}
        </div>
        <div className="content" onClick={() => mobileOpen && setMobileOpen(false)}>
          {spec && analysis && step && (
            <ol className="journey" aria-label={t('Your path')}>
              {JOURNEY.map((j, k) => (
                <li key={j.key} className={k < stepIdx ? 'done' : k === stepIdx ? 'on' : ''}>
                  <button onClick={() => open(j.page, j.anchor)} aria-current={k === stepIdx ? 'step' : undefined}>
                    <span className="j-n">{k < stepIdx ? <Icon name="check" size={14} /> : k + 1}</span>
                    <span className="j-l">{t(j.label)}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
          {analysisError && spec && <div className="note bad" style={{ maxWidth: 1320, margin: '0 auto 12px' }}>Model error: {analysisError}. Check the advanced inputs for invalid values.</div>}
          <ErrorBoundary resetKey={`${page}:${spec?.id ?? ''}`}>
            <Suspense fallback={<div className="empty"><Spinner /> Loading…</div>}>
              <Page />
            </Suspense>
          </ErrorBoundary>
          <footer className="page-foot hide-mobile">
            {t('Preliminary decision support – not an investment guarantee or approved engineering design.')}
            {ai && <span className="page-foot-ai"> · {ai.mode === 'artifact' ? 'AI: Claude (viewer)' : ai.mode === 'server' ? (ai.provider === 'gemini' ? 'AI: Gemini (live)' : 'AI: Claude API') : 'Offline mode · cited data'}</span>}
          </footer>
        </div>
        <nav className="tabbar show-mobile" aria-label="Quick navigation">
          {TABS.map((id) => {
            return (
              <button key={id} className={shown === id ? 'on' : ''} onClick={() => openGuarded(id)}>
                <Icon name={id} size={21} />
                <span>{t({ home: 'Home', dashboard: 'Result', financial: 'Money', reports: 'Report' }[id])}</span>
              </button>
            );
          })}
          <button className={mobileOpen ? 'on' : ''} onClick={() => setMobileOpen((o) => !o)}>
            <Icon name="menu" size={21} />
            <span>{t('All pages')}</span>
          </button>
        </nav>
      </main>
      <ChatWidget />
    </div>
  );
}
