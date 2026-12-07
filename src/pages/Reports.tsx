import { useState } from 'react';
import { saveFile } from '../lib/storage';
import { buildReport, SECTION_KEYS } from '../reports/content';
import { useProject } from '../state';
import { Note, PageHead, Panel, Spinner } from '../ui/components';

export default function Reports() {
  const { spec, analysis } = useProject();
  const [sections, setSections] = useState<Record<string, boolean>>(Object.fromEntries(SECTION_KEYS.map((s) => [s.key, true])));
  const lastAi = [...spec.aiLog].reverse().find((l) => l.task === 'interpretation');
  const [includeAi, setIncludeAi] = useState(false);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  const base = spec.name.replace(/[^\w-]+/g, '_').slice(0, 60);

  const run = async (kind: 'pdf' | 'docx' | 'xlsx' | 'json') => {
    setBusy(kind);
    setMsg(null);
    try {
      let blob: Blob;
      let ext: string = kind;
      if (kind === 'json') blob = new Blob([JSON.stringify({ project: spec, kpis: analysis.result.kpis, decision: analysis.decision, inputs: analysis.result.inputs, provenance: analysis.built.prov }, null, 1)], { type: 'application/json' });
      else if (kind === 'xlsx') {
        const { renderXlsx } = await import('../reports/xlsx');
        blob = await renderXlsx(spec, analysis);
      } else {
        const rep = buildReport(spec, analysis, { includeAi: includeAi && !!lastAi, aiText: lastAi?.summary, sections });
        const { reportImages } = await import('../reports/images');
        const imgs = await reportImages(spec, analysis);
        if (kind === 'pdf') {
          const { renderPdf } = await import('../reports/pdf');
          blob = await renderPdf(rep, imgs);
        } else {
          const { renderDocx } = await import('../reports/docx');
          blob = await renderDocx(rep, imgs);
          ext = 'docx';
        }
      }
      const ok = await saveFile(`${base}_feasibility.${ext}`, blob);
      setMsg(ok ? { tone: 'good', text: `${ext.toUpperCase()} generated (${(blob.size / 1024).toFixed(0)} KB).` } : { tone: 'bad', text: 'The download was cancelled or blocked.' });
    } catch (e) {
      console.error(e);
      setMsg({ tone: 'bad', text: `Report generation failed: ${(e as Error).message}` });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="page">
      <PageHead title="Report generation" desc="Generate a professional feasibility report from the current project. PDF and Word contain the same sections; the Excel workbook contains the full model with live formulas (change an input and NPV/IRR recalculate) and a check cell against the platform engine." />
      <div className="grid g2">
        <Panel title="Sections">
          <div className="grid g2">
            {SECTION_KEYS.map((s) => (
              <label key={s.key} className="check">
                <input type="checkbox" checked={sections[s.key]} onChange={(e) => setSections((x) => ({ ...x, [s.key]: e.target.checked }))} /> {s.label}
              </label>
            ))}
          </div>
          <label className="check" style={{ marginTop: 10 }}>
            <input type="checkbox" checked={includeAi} disabled={!lastAi} onChange={(e) => setIncludeAi(e.target.checked)} /> Include the latest AI interpretation (labelled as AI-generated){!lastAi && ' – generate one on the dashboard first'}
          </label>
        </Panel>
        <Panel title="Download">
          <div className="stack">
            {(
              [
                ['pdf', 'PDF report', 'Cover, executive summary, all selected sections, PFD, cash-flow and tornado charts, sources, limitations and AI-use statement.'],
                ['docx', 'Word report', 'Same content as the PDF, editable.'],
                ['xlsx', 'Excel model (live formulas)', 'Inputs → CAPEX → OPEX → cash flow → NPV/IRR; sensitivity, scenarios and sources sheets.'],
                ['json', 'Project data (JSON)', 'Full project specification, inputs, provenance and results for archiving or re-import.'],
              ] as const
            ).map(([k, label, d]) => (
              <div key={k} className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', gap: 12 }}>
                <div>
                  <b>{label}</b>
                  <div className="small muted">{d}</div>
                </div>
                <button className="btn primary" disabled={!!busy} onClick={() => run(k)}>
                  {busy === k ? <Spinner /> : null} Download
                </button>
              </div>
            ))}
            {msg && <Note tone={msg.tone}>{msg.text}</Note>}
          </div>
        </Panel>
      </div>
      <Note tone="warn">Reports state clearly that results are preliminary, show the data class of every input, and include the responsible-AI statement required by the course brief. Review AI-generated text before submitting.</Note>
    </div>
  );
}
