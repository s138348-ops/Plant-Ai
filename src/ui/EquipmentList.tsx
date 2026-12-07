import { equipmentTotal, suggestedEquipment, type EquipmentItem } from '../engine/builder';
import { full, omr, pct } from '../lib/format';
import { useProject } from '../state';
import { Note, NumInput, ProvBadge } from './components';

/** Customer-editable equipment list. Until the user edits it, it shows the archetype's main equipment with the
 *  scaled estimate split equally (labelled as a placeholder); the first edit makes it the project's own list. */
export default function EquipmentList({ compact }: { compact?: boolean }) {
  const { analysis, spec, update } = useProject();
  const b = analysis.built;
  const i = analysis.result.inputs;
  const own = !!spec.equipmentEdit?.length;
  const rows: EquipmentItem[] = own ? spec.equipmentEdit! : suggestedEquipment(b.template.equipmentList, i.equipmentCost, i.importedEquipmentShare);
  const set = (next: EquipmentItem[]) =>
    update((s) => {
      const overrides = { ...s.overrides };
      delete overrides.equipmentCost; // the list now defines E
      delete overrides.importedEquipmentShare;
      return { ...s, overrides, equipmentEdit: next };
    });
  const edit = (j: number, patch: Partial<EquipmentItem>) => set(rows.map((r, x) => (x === j ? { ...r, ...patch } : r)));
  const total = equipmentTotal(rows);
  const imported = rows.reduce((s, r) => s + (r.imported ? r.qty * r.unitCost : 0), 0);
  const installed = b.template.capexBasis !== 'factorial';
  return (
    <div className="equip">
      {!compact && (
        <p className="small muted" style={{ marginTop: 0 }}>
          {own ? 'Your equipment list sets the delivered equipment cost (E). ' : 'Suggested list for this industry. The costs are an equal split of the scaled estimate (a placeholder). Change any line, add or remove items, or type in a vendor quotation; the first change makes it your list. '}
          {installed
            ? 'This industry is costed on an installed (EPC) basis, so enter installed costs; owner’s costs and contingency are added on top.'
            : 'Installation, piping, instruments, electrical, buildings, engineering and contingency are then calculated from E with the Peters et al. factors (see the breakdown).'}
        </p>
      )}
      <div className="table-wrap">
        <table className="t compact">
          <thead>
            <tr><th>Equipment item</th><th className="num">Qty</th><th className="num">Unit cost (OMR)</th><th>Imported</th><th className="num">Total (OMR)</th><th>Basis / quotation</th><th /></tr>
          </thead>
          <tbody>
            {rows.map((r, j) => (
              <tr key={j}>
                <td style={{ minWidth: 260 }}>
                  <input type="text" value={r.name} aria-label={`Item ${j + 1} name`} onChange={(e) => edit(j, { name: e.target.value })} />
                </td>
                <td className="num"><NumInput value={r.qty} width={60} min={0} step={1} ariaLabel={`${r.name} quantity`} onCommit={(v) => edit(j, { qty: Math.max(0, Math.round(v)) })} /></td>
                <td className="num"><NumInput value={r.unitCost} width={120} min={0} ariaLabel={`${r.name} unit cost`} overridden={own && !/^Equal split/.test(r.basis ?? '')} onCommit={(v) => edit(j, { unitCost: Math.max(0, v), basis: /^Equal split/.test(r.basis ?? '') ? 'Entered by you' : r.basis })} /></td>
                <td><input type="checkbox" checked={r.imported} aria-label={`${r.name} imported`} onChange={(e) => edit(j, { imported: e.target.checked })} /></td>
                <td className="num">{full(r.qty * r.unitCost)}</td>
                <td style={{ minWidth: 180 }}>
                  <input type="text" value={r.basis ?? ''} placeholder="e.g. Vendor X quote, 12/2026" aria-label={`${r.name} basis`} onChange={(e) => edit(j, { basis: e.target.value })} />
                </td>
                <td><button className="btn sm ghost" aria-label={`Remove ${r.name}`} onClick={() => set(rows.filter((_, x) => x !== j))}>✕</button></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td><b>Delivered equipment cost (E)</b></td><td /><td /><td className="small">{pct(total ? imported / total : 0, 0)} imported</td>
              <td className="num"><b>{full(total)}</b></td><td /><td />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn sm" onClick={() => set([...rows, { name: 'New equipment item', qty: 1, unitCost: 0, imported: true, basis: 'Entered by you' }])}>+ Add item</button>
        {own && (
          <button className="btn sm ghost" onClick={() => update((s) => ({ ...s, equipmentEdit: undefined }))}>↺ Back to the estimate</button>
        )}
        <ProvBadge prov={b.prov.equipmentCost} />
        <span className="small muted">Plant total (TCI) with this list: OMR {omr(analysis.result.kpis.tci)}</span>
      </div>
      {own && total === 0 && <Note tone="bad">The equipment list totals zero, so the plant has no equipment cost. Add costs or go back to the estimate.</Note>}
    </div>
  );
}
