import { DB_VERSION } from '../data/db';
import { t } from '../lib/i18n';
import { useApp } from '../state';
import { Note, PageHead, Panel, Seg } from '../ui/components';

export default function Settings() {
  const { lang, setLang, theme, setTheme, ai, storageMode, mcRuns, setMcRuns } = useApp();
  return (
    <div className="page">
      <PageHead title="Settings" />
      <div className="grid g2">
        <Panel title="Display">
          <div className="stack">
            <div className="field"><label>{t('Language')}</label><Seg value={lang} onChange={setLang} options={[{ v: 'en', label: 'English' }, { v: 'ar', label: 'العربية' }]} /><span className="hint">Arabic switches the layout to right-to-left. Navigation and key terms are translated; detailed engineering notes remain in English.</span></div>
            <div className="field"><label>{t('Theme')}</label><Seg value={theme} onChange={setTheme} options={[{ v: 'light', label: t('Light') }, { v: 'system', label: t('System') }, { v: 'dark', label: t('Dark') }]} /></div>
            <div className="field"><label>Monte Carlo runs</label><Seg value={String(mcRuns)} onChange={(v) => setMcRuns(Number(v))} options={['300', '600', '1000', '2000'].map((v) => ({ v, label: v }))} /></div>
          </div>
        </Panel>
        <Panel title="Connections">
          <table className="t compact"><tbody>
            <tr><td>AI</td><td>{ai ? <><b>{ai.mode}</b> – {ai.detail}</> : 'checking…'}</td></tr>
            <tr><td>Live web research</td><td>{ai?.research ? 'available (server + API key)' : 'unavailable'}</td></tr>
            <tr><td>Project storage</td><td>{storageMode === 'claude-db' ? 'Private Artifact storage (per user)' : storageMode === 'server' ? 'Project server (JSON files)' : 'Browser local storage'}</td></tr>
            <tr><td>Database version</td><td className="mono">{DB_VERSION}</td></tr>
            <tr><td>Currency</td><td>Omani rial (OMR); 1 USD = 0.3845 OMR (CBO peg)</td></tr>
          </tbody></table>
        </Panel>
      </div>
      <Panel title="Responsible use">
        <div className="stack small">
          <Note tone="warn">{t('Preliminary decision support – not an investment guarantee or approved engineering design.')}</Note>
          <p>The economics are computed by a deterministic, unit-tested engine (Peters, Timmerhaus & West factor method; discounted cash flow). AI is used only to classify ideas, propose clearly labelled assumptions, research cited values (server mode), generate scenarios and explain results. AI never computes NPV/IRR and never overwrites customer inputs.</p>
          <p>Values are classed as Official, Market, Reference, Estimate, AI or Customer. Estimates and AI values must be replaced by quotations or official data before any investment decision. Tax incentives require confirmation with the Tax Authority and the relevant zone authority.</p>
          <p>Prompt-injection safeguards: web content and uploaded text are passed to the model as data with explicit instructions to ignore embedded instructions; AI outputs are parsed as JSON, validated, clamped to plausible ranges and never executed.</p>
        </div>
      </Panel>
    </div>
  );
}
