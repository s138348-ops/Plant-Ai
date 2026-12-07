// Writes the Excel model for every archetype (used by scripts/verify-excel.py, which recalculates the
// workbooks in LibreOffice and checks that the formula NPV equals the engine NPV).
import fs from 'node:fs';
import { expect, test } from 'vitest';
import { TEMPLATES } from '../src/data/templates';
import { newSpec } from '../src/engine/builder';
import { analyse } from '../src/engine/engineering';
import { renderXlsx } from '../src/reports/xlsx';

const OUT = process.env.XLSX_OUT;
test('excel workbooks are generated for every archetype', async () => {
  for (const t of TEMPLATES) {
    const a = analyse(newSpec({ idea: t.name, templateId: t.id }), 50);
    const blob = await renderXlsx(newSpec({ idea: t.name, templateId: t.id }), a);
    expect(blob.size).toBeGreaterThan(5000);
    if (OUT) fs.writeFileSync(`${OUT}/${t.id}.xlsx`, Buffer.from(await blob.arrayBuffer()));
  }
}, 60000);
