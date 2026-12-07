import { useMemo, useState } from 'react';
import { findTemplate } from '../data/templates';
import { newSpec, type ProjectSpec } from '../engine/builder';
import { analyse } from '../engine/engineering';
import { omr, pct, price, yrs } from '../lib/format';
import { t } from '../lib/i18n';
import { saveFile, store } from '../lib/storage';
import { useApp } from '../state';
import { GroupBarChart } from '../ui/charts';
import { Empty, Note, PageHead, Panel } from '../ui/components';

export default function Saved() {
  const { projects, setSpec, go, deleteProject, refreshProjects, spec, storageMode } = useApp();
  const [sel, setSel] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const chosen = projects.filter((p) => sel.includes(p.id));
  const comp = useMemo(() => chosen.map((p) => { try { return { p, a: analyse(p, 300) }; } catch { return null; } }).filter(Boolean) as { p: ProjectSpec; a: ReturnType<typeof analyse> }[], [chosen]);

  const duplicate = async (p: ProjectSpec) => {
    const d = newSpec({ ...p, id: undefined, name: `${p.name} (copy)`, createdAt: undefined });
    await store.save(d);
    await refreshProjects();
  };
  const importFile = async (f: File) => {
    try {
      const j = JSON.parse(await f.text());
      if (!j || typeof j.idea !== 'string' || typeof j.templateId !== 'string') throw new Error('Not a project file');
      const p = newSpec({ ...j, id: undefined, name: String(j.name ?? j.idea).slice(0, 80) });
      if (!p.customTemplate && !findTemplate(p.templateId)) throw new Error('Unknown archetype in file');
      await store.save(p);
      await refreshProjects();
      setMsg(`Imported “${p.name}”.`);
    } catch (e) {
      setMsg(`Import failed: ${(e as Error).message}`);
    }
  };

  const rows: [string, (a: ReturnType<typeof analyse>) => string][] = [
    ['Archetype', (a) => a.built.template.name],
    ['Location', (a) => a.built.location.name],
    ['Capacity', (a) => `${omr(a.result.inputs.capacity)} ${a.result.inputs.unit}/yr`],
    ['Total capital investment', (a) => omr(a.result.kpis.tci)],
    ['Annual revenue', (a) => omr(a.result.kpis.revenue)],
    ['Net profit', (a) => omr(a.result.kpis.netProfit)],
    ['Net present value', (a) => omr(a.result.kpis.npv)],
    ['Internal rate of return', (a) => pct(a.result.kpis.irr)],
    ['Return on investment', (a) => pct(a.result.kpis.roi)],
    ['Payback (simple)', (a) => yrs(a.result.kpis.paybackSimple)],
    ['Unit production cost', (a) => price(a.result.kpis.unitCost)],
    ['Minimum selling price', (a) => (a.result.kpis.msp === null ? '—' : price(a.result.kpis.msp))],
    ['P(NPV > 0)', (a) => pct(a.mc.probPositive, 0)],
    ['Feasibility decision', (a) => a.decision.cls],
  ];

  return (
    <div className="page">
      <PageHead title="Saved projects & comparison" desc={`Projects are stored ${storageMode === 'claude-db' ? 'in your private Artifact storage (only you can read them)' : storageMode === 'server' ? 'on the project server' : 'in this browser (local storage)'}. Select two or more to compare.`} actions={<label className="btn sm">Import JSON<input type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} /></label>} />
      {msg && <Note>{msg}</Note>}
      <Panel flush>
        {projects.length === 0 ? <Empty>No saved projects yet.</Empty> : (
          <div className="table-wrap">
            <table className="t compact">
              <thead><tr><th /><th>{t('Project name')}</th><th>Archetype</th><th>Created</th><th>Updated</th><th /></tr></thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td><input type="checkbox" aria-label={`Compare ${p.name}`} checked={sel.includes(p.id)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, p.id] : s.filter((x) => x !== p.id)))} /></td>
                    <td>{p.name}{spec?.id === p.id && <span className="pill info" style={{ marginInlineStart: 6 }}>open</span>}</td>
                    <td className="small">{p.customTemplate?.name ?? findTemplate(p.templateId)?.name}</td>
                    <td className="small muted">{p.createdAt.slice(0, 10)}</td>
                    <td className="small muted">{p.updatedAt.slice(0, 16).replace('T', ' ')}</td>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <button className="btn sm" onClick={() => { setSpec(p); go('dashboard'); }}>{t('Open')}</button>
                        <button className="btn sm" onClick={() => duplicate(p)}>{t('Duplicate')}</button>
                        <button className="btn sm" onClick={() => saveFile(`${p.name.replace(/[^\w-]+/g, '_')}.json`, new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' }))}>JSON</button>
                        {confirm === p.id ? (
                          <><button className="btn sm danger" onClick={() => { deleteProject(p.id); setConfirm(null); setSel((s) => s.filter((x) => x !== p.id)); }}>Confirm delete</button><button className="btn sm ghost" onClick={() => setConfirm(null)}>Cancel</button></>
                        ) : <button className="btn sm ghost" onClick={() => setConfirm(p.id)}>{t('Delete')}</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {comp.length >= 2 && (
        <>
          <Panel title={t('Compare')}>
            <GroupBarChart data={comp.map(({ p, a }) => ({ name: p.name.slice(0, 22), npv: a.result.kpis.npv, tci: a.result.kpis.tci }))} series={[{ key: 'tci', label: 'TCI' }, { key: 'npv', label: 'NPV' }]} height={240} />
          </Panel>
          <Panel flush>
            <div className="table-wrap">
              <table className="t compact">
                <thead><tr><th>Metric</th>{comp.map(({ p }) => <th key={p.id} className="num">{p.name}</th>)}</tr></thead>
                <tbody>{rows.map(([label, f]) => <tr key={label}><td>{t(label)}</td>{comp.map(({ p, a }) => <td key={p.id} className="num">{f(a)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
