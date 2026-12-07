import { VALIDATION_CASES } from '../engine/validation';
import { useState } from 'react';
import { classifyIdea, type Classification } from '../ai/agents';
import { DB_VERSION, LOCATIONS } from '../data/db';
import HeroMap from '../ui/HeroMap';
import { SHOWCASE_ID, showcaseAmmonia } from '../data/showcase';
import { Icon } from '../ui/icons';
import { TEMPLATES, findTemplate } from '../data/templates';
import { newSpec, type ProjectSpec } from '../engine/builder';
import { compareLocations } from '../engine/engineering';
import { omr, pct, yrs } from '../lib/format';
import { t } from '../lib/i18n';
import { useApp } from '../state';
import { Note, Panel, Spinner } from '../ui/components';
import AdvancedInputs from './AdvancedInputs';
import ProjectSetup from './ProjectSetup';

export const EXAMPLES: { label: string; idea: string; capacity?: number; location?: string; budget?: number }[] = [
  { label: 'Green ammonia (Duqm)', idea: 'Green ammonia plant powered by solar and wind electricity for export, in Duqm', location: 'duqm' },
  { label: 'Polymer: HDPE pipes', idea: 'HDPE plastic pipe extrusion factory for water and gas networks', location: 'sohar_fz' },
  { label: 'Solar PV plant', idea: 'Solar PV power plant supplying an industrial customer' },
  { label: 'Water treatment (SWRO)', idea: 'Seawater reverse osmosis desalination plant selling water under a bulk water purchase agreement' },
  { label: 'Greenhouse farming', idea: 'Hydroponic greenhouse growing tomatoes and cucumbers for the local market' },
  { label: 'Food: date processing', idea: 'Date processing and packing factory with date paste production', location: 'nizwa' },
  { label: 'Small café', idea: 'Specialty coffee café in Muscat', location: 'muscat', budget: 60000 },
];

export default function Home() {
  const { spec, setSpec, analysis, go, projects, ai } = useApp();
  const [idea, setIdea] = useState('');
  const [desc, setDesc] = useState('');
  const [capacity, setCapacity] = useState('');
  const [aiCap, setAiCap] = useState(true);
  const [loc, setLoc] = useState('');
  const [budget, setBudget] = useState('');
  const [archetype, setArchetype] = useState('');
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState<Classification | null>(null);
  const [err, setErr] = useState('');

  const create = async (ex?: (typeof EXAMPLES)[number]) => {
    const theIdea = (ex?.idea ?? idea).trim();
    if (!theIdea) {
      setErr('Describe your business idea first.');
      return;
    }
    setErr('');
    try {
      setBusy(ai?.mode === 'offline' || archetype ? 'Classifying the idea…' : 'The AI is classifying the idea…');
      let cls: Classification;
      if (archetype && !ex) cls = { templateId: archetype, confidence: 'high', reasoning: 'Archetype chosen by the customer.', by: 'default', alternatives: [] };
      else cls = await classifyIdea(theIdea, ex ? '' : desc);
      setResult(cls);
      const tpl = cls.customTemplate ?? findTemplate(cls.templateId)!;
      const cap = ex ? (ex.capacity ?? null) : !aiCap && capacity ? Number(capacity) : null;
      const bud = ex ? (ex.budget ?? null) : budget ? Number(budget) : null;
      let s: ProjectSpec = newSpec({
        idea: theIdea,
        description: ex ? undefined : desc || undefined,
        templateId: tpl.id,
        customTemplate: cls.customTemplate,
        name: cls.projectName ?? (ex ? ex.label : theIdea.slice(0, 60)),
        capacity: cap,
        budget: bud,
        locationId: ex?.location ?? (loc || null),
        dbVersion: DB_VERSION,
      });
      s.aiLog = [{ at: new Date().toISOString(), task: 'classification', summary: `${cls.by === 'ai' ? 'AI' : cls.by === 'keywords' ? 'Keyword classifier' : 'Customer'}: ${tpl.name}. ${cls.reasoning}` }];
      if (!s.locationId) {
        setBusy('Ranking Omani locations with the full model…');
        await new Promise((r) => setTimeout(r, 20));
        const ranked = compareLocations(s);
        const best = ranked[0];
        s = { ...s, locationId: best.loc.id };
        s.aiLog.push({ at: new Date().toISOString(), task: 'location', summary: `Location recommended by the weighted location matrix: ${best.loc.name} (score ${best.weighted.toFixed(0)}/100, NPV ${omr(best.result.kpis.npv)} OMR).${cls.suggestedLocationId ? ` AI suggested ${cls.suggestedLocationId}.` : ''}` });
      }
      setSpec(s);
      setBusy('');
      if (!ex) {
        setIdea('');
        setDesc('');
        // Custom idea: continue with step 2 (project definition) on this page.
        setTimeout(() => {
          document.getElementById('setup')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 150);
      } else go('dashboard');
    } catch (e) {
      setBusy('');
      setErr((e as Error).message);
    }
  };

  return (
    <div className="page">
      <section className={`hero${spec ? ' compact' : ''}`}>
        <div className="hero-art"><HeroMap /></div>
        <div className="hero-text">
          <div className="eyebrow on-dark">
            <span className="eyebrow-icon"><Icon name="home" size={16} /></span>
            {t('Home & projects')}
          </div>
          <h1>{t('Oman Project Feasibility Calculator')}</h1>
          <p className="hero-desc"><>Describe a business idea in a sentence and get back a complete first pass at its numbers: investment, running costs, revenue, tax and return – pre-filled from cited Omani data, then yours to adjust and read in plain language. First time here? Open the <a href="#" onClick={(e) => { e.preventDefault(); go('guide'); }}>guide & glossary</a> or ask the assistant (bottom-right).</></p>
          <div className="hero-cta">
            <button className="btn light" onClick={() => { const el = document.getElementById('idea'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => el?.focus(), 400); }}>Start your feasibility study</button>
            <button className="btn dark" onClick={() => go('validation')}>Checked against {VALIDATION_CASES.length} real projects</button>
          </div>
        </div>
        <span className="hero-render-note">Candidate locations across Oman · illustrative</span>
        <ul className="hero-trust">
          <li>
            <span className="hero-trust-icon"><Icon name="validation" size={18} /></span>
            <span><b>Checked against real plants</b><small>Every archetype is run at a real project's own capacity and compared with its published cost or price, not tuned to match.</small></span>
          </li>
          <li>
            <span className="hero-trust-icon"><Icon name="reports" size={18} /></span>
            <span><b>Cross-checked in Excel</b><small>Each case is rebuilt with native spreadsheet formulas; the two engines agree on NPV to within a fraction of a rial.</small></span>
          </li>
          <li>
            <span className="hero-trust-icon"><Icon name="sources" size={18} /></span>
            <span><b>Every figure is sourced</b><small>Tariffs, taxes and costs link back to a dated, named source – official, market or textbook – never an unlabelled guess.</small></span>
          </li>
          <li>
            <span className="hero-trust-icon"><Icon name="check" size={18} /></span>
            <span><b>Honest about its limits</b><small>Capital costs are AACE Class 4–5 estimates (−30%/+50%): a screening tool, not a substitute for vendor quotations.</small></span>
          </li>
        </ul>
      </section>


      <Panel title="Step 1 – describe your idea" sub={ai ? ai.detail : 'Checking AI availability…'}>
        <div className="stack">
          <div className="field">
            <label htmlFor="idea">{t('Describe your business idea')} *</label>
            <textarea id="idea" rows={2} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="e.g. A factory producing recycled PET flakes from post-consumer bottles in Sohar" />
          </div>
          <div className="field">
            <label htmlFor="desc">Business description (optional)</label>
            <textarea id="desc" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Products, target customers, technology preferences, anything you already know…" />
          </div>
          <div className="grid g4">
            <div className="field">
              <label>{t('Capacity')} (optional)</label>
              <label className="check">
                <input type="checkbox" checked={aiCap} onChange={(e) => setAiCap(e.target.checked)} /> {t('Let AI recommend')}
              </label>
              {!aiCap && <input type="number" min={0} value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="units per year" />}
            </div>
            <div className="field">
              <label>{t('Preferred location')} (optional)</label>
              <select value={loc} onChange={(e) => setLoc(e.target.value)}>
                <option value="">{t('Let AI recommend')}</option>
                {LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>{t('Available budget (OMR)')} (optional)</label>
              <input type="number" min={0} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Sizes the plant to the budget" />
            </div>
            <div className="field">
              <label>Industry archetype (optional)</label>
              <select value={archetype} onChange={(e) => setArchetype(e.target.value)}>
                <option value="">Auto-detect from the idea</option>
                {TEMPLATES.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="row">
            <button className="btn primary" disabled={!!busy} onClick={() => create()}>
              {busy ? <Spinner /> : null} {t('Create & analyse')}
            </button>
            {busy && <span className="small muted">{busy}</span>}
          </div>
          {err && <Note tone="bad">{err}</Note>}
          {result && !busy && (
            <Note>
              Classified as <b>{result.customTemplate?.name ?? findTemplate(result.templateId)?.name}</b> ({result.by === 'ai' ? 'AI' : result.by}, {result.confidence} confidence). {result.reasoning}
              {result.customTemplate && ' A new AI-generated archetype was created; all of its values are labelled “AI assumption”.'}
            </Note>
          )}
          <div>
            <div className="showcase-card">
              <div>
                <div className="small muted">Saved showcase project</div>
                <b>Green ammonia 400,000 t/yr – Duqm (feasible case)</b>
                <div className="small muted">Database defaults plus two cited customer choices: a green-premium offtake price and Chinese alkaline electrolysers.</div>
              </div>
              <button className="btn primary" disabled={!!busy} onClick={() => { const existing = projects.find((p) => p.id === SHOWCASE_ID); setSpec(existing ?? showcaseAmmonia()); go('dashboard'); }}>
                Open the case →
              </button>
            </div>
            <button className="val-strip-card" onClick={() => go('validation')}>
              <Icon name="validation" size={22} />
              <span>
                <b>Checked against {VALIDATION_CASES.length} real projects</b>
                <span className="small muted"> Omani plants (Ibri II solar, Barka 5 desalination, Sohar and Salalah flour mills, PDO oil), Ma’aden and Coromandel acid plants, a Sulphur 80 WDG plant and published benchmarks – each run live and compared with the published figure, and saved under Saved projects.</span>
              </span>
              <span className="val-strip-go">See results →</span>
            </button>
            <div className="small muted" style={{ marginBottom: 6, marginTop: 14 }}>
              Course test cases (one click):
            </div>
            <div className="row">
              {EXAMPLES.map((ex) => (
                <button key={ex.label} className="btn sm" disabled={!!busy} onClick={() => create(ex)}>
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Panel>

      {spec && analysis && (
        <>
          <Panel
            title={`Current project: ${spec.name}`}
            actions={
              <button className="btn sm primary" onClick={() => go('dashboard')}>
                {t('Executive dashboard')} →
              </button>
            }
          >
            <div className="row small">
              <span className="pill">{analysis.built.template.name}</span>
              <span className="pill">{analysis.built.location.name}</span>
              <span className="pill">
                {omr(analysis.result.inputs.capacity)} {analysis.result.inputs.unit}/yr
              </span>
              <span className="pill">TCI {omr(analysis.result.kpis.tci)} OMR</span>
              <span className={`pill ${analysis.result.kpis.npv >= 0 ? 'good' : 'bad'}`}>NPV {omr(analysis.result.kpis.npv)} OMR</span>
              <span className="pill">IRR {pct(analysis.result.kpis.irr)}</span>
              <span className="pill">{analysis.decision.cls}</span>
            </div>
          </Panel>
          <div id="setup" />
          <ProjectSetup />
          <details className="setup-step">
            <summary>
              <span className="step-n">+</span>
              <span>
                <b>Expert mode – every model input</b>
                <span className="small muted"> · full input table with sources, overrides and AI assumption review</span>
              </span>
            </summary>
            <div className="setup-body">
              <AdvancedInputs />
            </div>
          </details>
        </>
      )}

      <Panel title="Recent projects" actions={<button className="btn sm" onClick={() => go('saved')}>{t('Saved projects & comparison')}</button>}>
        {projects.length === 0 ? (
          <div className="small muted">No saved projects yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="t compact">
              <thead>
                <tr>
                  <th>{t('Project name')}</th>
                  <th>Archetype</th>
                  <th>Updated</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {projects.slice(0, 8).map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td className="small">{p.customTemplate?.name ?? findTemplate(p.templateId)?.name ?? p.templateId}</td>
                    <td className="small muted">{p.updatedAt.slice(0, 16).replace('T', ' ')}</td>
                    <td>
                      <button className="btn sm" onClick={() => { setSpec(p); go('dashboard'); }} disabled={spec?.id === p.id}>
                        {spec?.id === p.id ? 'Open' : t('Open')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <div className="tiny muted">Payback and IRR shown as “—” or “not reached” ({yrs(null)}) when they do not exist for the cash-flow profile.</div>
    </div>
  );
}
