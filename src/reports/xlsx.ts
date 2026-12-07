import { SOCIAL_CEILING_OMR, staffCost } from '../engine/model';
// Excel workbook with live formulas: Inputs → CAPEX → OPEX → CashFlow → NPV/IRR.
// Change any blue input cell and the workbook recalculates. A check cell compares the workbook NPV
// with the platform engine NPV.
import ExcelJS from 'exceljs';
import { CLASS_LABEL, DB_VERSION, source } from '../data/db';
import type { ProjectSpec } from '../engine/builder';
import type { FullAnalysis } from '../engine/engineering';
import type { Provenance } from '../engine/types';

const INPUT_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6F0F7' } };
const HEAD_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F5C8C' } };
const NUM = '#,##0;[Red]-#,##0';
const NUM3 = '#,##0.000';
const PCT = '0.00%';

const provTxt = (p?: Provenance) => (p ? `${CLASS_LABEL[p.cls] ?? p.cls}${p.sources.length ? ' – ' + p.sources.map((s) => (s.startsWith('https://') ? s : source(s)?.publisher ?? s)).join('; ') : ''}` : '');

export async function renderXlsx(spec: ProjectSpec, a: FullAnalysis): Promise<Blob> {
  const i = a.result.inputs;
  const r = a.result;
  const b = a.built;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Oman Project Feasibility Calculator';
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  // ---------------- README
  const rd = wb.addWorksheet('README');
  rd.columns = [{ width: 110 }];
  [
    `${spec.name} – preliminary techno-economic model`,
    `Generated ${new Date().toISOString().slice(0, 10)} by the Oman Project Feasibility Calculator (database ${DB_VERSION}). Values in OMR, ex-VAT, nominal.`,
    'Blue cells are inputs. All other figures are Excel formulas linked to them (Inputs → CAPEX → OPEX → CashFlow).',
    'Tax depreciation and recoverable-VAT timing are exported from the engine as values (re-export after changing capital inputs if you need them exact).',
    'Corporate tax: holiday years and loss carry-forward are modelled with formulas; the amounts of losses that expire unused after 5 years are exported from the engine as constants inside the Losses b/f formulas.',
    'CashFlow!NPV is compared with the platform engine NPV in the check cell (CashFlow sheet, Summary block).',
    'Preliminary decision support – not an investment guarantee or approved engineering design.',
  ].forEach((t, k) => {
    const c = rd.getCell(k + 1, 1);
    c.value = t;
    c.alignment = { wrapText: true };
    if (k === 0) c.font = { bold: true, size: 14 };
  });

  // ---------------- Inputs
  const inp = wb.addWorksheet('Inputs');
  inp.columns = [{ header: 'Parameter', width: 46 }, { header: 'Value', width: 16 }, { header: 'Unit', width: 16 }, { header: 'Data class & source', width: 60 }];
  styleHead(inp.getRow(1));
  const ref: Record<string, string> = {};
  let row = 2;
  const add = (key: string, label: string, value: number, unit: string, prov?: Provenance, fmt?: string) => {
    inp.getCell(row, 1).value = label;
    const c = inp.getCell(row, 2);
    c.value = value;
    c.fill = INPUT_FILL;
    c.numFmt = fmt ?? (unit.includes('%') || unit === 'fraction' ? PCT : Math.abs(value) < 10 && value % 1 ? NUM3 : NUM);
    inp.getCell(row, 3).value = unit;
    inp.getCell(row, 4).value = provTxt(prov ?? b.prov[key]);
    ref[key] = `Inputs!$B$${row}`;
    row++;
  };
  const section = (t: string) => {
    inp.getCell(row, 1).value = t;
    inp.getCell(row, 1).font = { bold: true, color: { argb: 'FF0F5C8C' } };
    row++;
  };
  section('Production & revenue');
  add('capacity', 'Design capacity', i.capacity, `${i.unit}/yr`);
  add('utilisation', 'Steady-state utilisation', i.utilisation, 'fraction');
  add('salesFraction', 'Saleable share of production', i.salesFraction, 'fraction', b.prov.salesFraction);
  add('price', 'Selling price', i.price, `OMR/${i.unit}`);
  add('priceEscalation', 'Price escalation', i.priceEscalation, 'fraction');
  add('costEscalation', 'Cost escalation', i.costEscalation, 'fraction');
  add('labourEscalation', 'Omani salary escalation (MR 317/2025)', i.labourEscalation, 'fraction');
  add('marketingPctRevenue', 'Selling & distribution', i.marketingPctRevenue, 'fraction');
  section('Capital cost');
  add('equipmentCost', 'Delivered equipment cost E', i.equipmentCost, 'OMR');
  add('importedEquipmentShare', 'Imported share of equipment', i.importedEquipmentShare, 'fraction');
  add('customsRate', 'Customs duty rate', i.customsRate, 'fraction');
  add('customsExempt', 'Customs exempt (1 = yes)', i.customsExempt ? 1 : 0, 'flag', undefined, '0');
  add('vatRate', 'VAT rate', i.vatRate, 'fraction');
  add('vatNonRec', 'Input VAT non-recoverable (1 = yes)', i.vatMode === 'nonRecoverable' ? 1 : 0, 'flag', b.prov.vatRate, '0');
  const F = i.factors;
  const facs: [keyof typeof F, string][] = [['installation', 'Installation'], ['instrumentation', 'Instrumentation & control'], ['piping', 'Piping'], ['electrical', 'Electrical'], ['buildings', 'Buildings'], ['yard', 'Yard improvements'], ['serviceFacilities', 'Service facilities'], ['engineering', 'Engineering & supervision'], ['construction', 'Construction expenses'], ['legal', 'Legal'], ['contractorFee', "Contractor's fee"], ['contingency', 'Contingency']];
  for (const [kk, l] of facs) add(`f_${kk}`, `Factor: ${l} (× E)`, F[kk], 'ratio', b.prov.factors, '0.000');
  add('sitePrep', 'Site preparation', i.sitePrep, 'OMR');
  add('landPurchase', 'Land purchase', i.landPurchase, 'OMR');
  add('otherCapex', 'Other capital items', i.otherCapex.reduce((s, o) => s + o.amount, 0), 'OMR');
  add('startupPct', 'Start-up expenses', i.startupPct, 'fraction');
  add('workingCapitalPct', 'Working capital', i.workingCapitalPct, 'fraction');
  section('Utilities & variable');
  add('electricityKwhPerUnit', 'Electricity use', i.electricityKwhPerUnit, `kWh/${i.unit}`);
  add('electricityPrice', 'Electricity tariff', i.electricityPrice, 'OMR/kWh', undefined, '0.0000');
  add('waterM3PerUnit', 'Water use', i.waterM3PerUnit, `m3/${i.unit}`);
  add('waterPrice', 'Water tariff', i.waterPrice, 'OMR/m3');
  add('gasMMBtuPerUnit', 'Gas use', i.gasMMBtuPerUnit, `MMBtu/${i.unit}`);
  add('gasPriceUsd', 'Gas price', i.gasPriceUsd, 'USD/MMBtu');
  add('fx', 'Exchange rate', 0.3845, 'OMR per USD', { cls: 'official', sources: ['cbo_peg'], confidence: 'high' }, '0.0000');
  add('fuelLPerUnit', 'Diesel use', i.fuelLPerUnit, `L/${i.unit}`);
  add('fuelPrice', 'Diesel price', i.fuelPrice, 'OMR/L');
  add('consumablesPerUnit', 'Consumables', i.consumablesPerUnit, `OMR/${i.unit}`);
  add('packagingPerUnit', 'Packaging', i.packagingPerUnit, `OMR/${i.unit}`);
  add('transportTonnesPerUnit', 'Tonnes shipped per unit', i.transportTonnesPerUnit, `t/${i.unit}`);
  add('transportKmToMarket', 'Road distance to market', i.transportKmToMarket, 'km');
  add('freightRate', 'Freight rate', i.freightRate, 'OMR/t.km', undefined, '0.000');
  add('otherVariablePerUnit', 'Other variable', i.otherVariablePerUnit, `OMR/${i.unit}`);
  section('Fixed costs');
  add('socialOmani', 'Employer social insurance – Omani', i.socialOmani, 'fraction');
  add('socialExpat', 'Employer social insurance – expatriate', i.socialExpat, 'fraction');
  add('expatOverhead', 'Expatriate overhead', i.expatOverhead, 'fraction');
  add('maintenancePct', 'Maintenance', i.maintenancePct, 'fraction of FCI');
  add('insurancePct', 'Insurance', i.insurancePct, 'fraction of FCI');
  add('landArea', 'Plot area', i.landArea, 'm2');
  add('landRentPerM2', 'Land lease rate', i.landRentPerM2, 'OMR/m2/yr', undefined, '0.000');
  add('adminPctOfLabour', 'Overhead & administration', i.adminPctOfLabour, 'fraction of labour');
  add('licencesAnnual', 'Licences & permits', i.licencesAnnual, 'OMR/yr');
  add('otherFixedAnnual', 'Other fixed', i.otherFixedAnnual, 'OMR/yr');
  section('Finance & tax');
  add('citRate', 'Corporate income tax', i.citRate, 'fraction');
  add('taxHolidayYears', 'Tax holiday', i.taxHolidayYears, 'years', undefined, '0');
  add('debtFraction', 'Debt share', i.debtFraction, 'fraction');
  add('interestRate', 'Interest rate', i.interestRate, 'fraction');
  add('costOfEquity', 'Cost of equity', i.costOfEquity, 'fraction');
  add('salvagePct', 'Salvage value (share of depreciable)', i.salvagePct, 'fraction');
  inp.views = [{ state: 'frozen', ySplit: 1 }];
  const R = (k: string) => ref[k];

  // ---------------- CAPEX
  const cx = wb.addWorksheet('CAPEX');
  cx.columns = [{ header: 'Item', width: 44 }, { header: 'OMR', width: 18 }, { header: 'Formula basis', width: 50 }];
  styleHead(cx.getRow(1));
  const cRef: Record<string, string> = {};
  let cr = 2;
  const cline = (key: string, label: string, formula: string, result: number, basis: string, bold = false) => {
    cx.getCell(cr, 1).value = label;
    const c = cx.getCell(cr, 2);
    c.value = { formula, result };
    c.numFmt = NUM;
    cx.getCell(cr, 3).value = basis;
    if (bold) cx.getRow(cr).font = { bold: true };
    cRef[key] = `CAPEX!$B$${cr}`;
    cr++;
  };
  const cap = r.capex;
  const L = (key: string) => cap.lines.find((l) => l.key === key)?.amount ?? 0;
  cline('E', 'Purchased equipment (delivered)', `${R('equipmentCost')}`, cap.equipment, 'Input E');
  cline('customs', 'Customs on imported equipment', `IF(${R('customsExempt')}=1,0,${R('equipmentCost')}*${R('importedEquipmentShare')}*${R('customsRate')})`, cap.customsOnEquipment, 'rate × imported share × E');
  const direct: string[] = [cRef.E, cRef.customs];
  for (const [kk, l] of facs.slice(0, 7)) {
    cline(kk, l, `${R(`f_${kk}`)}*${cRef.E}`, (F[kk] as number) * cap.equipment, 'factor × E');
    direct.push(cRef[kk]);
  }
  cline('direct', 'Total direct cost', direct.map((d) => d.replace('CAPEX!', '')).join('+'), cap.direct, 'Σ', true);
  const ind: string[] = [];
  for (const [kk, l] of facs.slice(7, 11)) {
    cline(kk, l, `${R(`f_${kk}`)}*${cRef.E}`, (F[kk] as number) * cap.equipment, 'factor × E');
    ind.push(cRef[kk].replace('CAPEX!', ''));
  }
  cline('indirect', 'Total indirect cost', ind.join('+'), cap.indirect, 'Σ', true);
  cline('cont', 'Contingency', `${R('f_contingency')}*${cRef.E}`, cap.contingency, 'factor × E');
  cline('fci', 'Fixed capital investment (FCI)', `${cRef.direct}+${cRef.indirect}+${cRef.cont}+${R('otherCapex')}+${R('sitePrep')}+${R('landPurchase')}`, cap.fci, 'direct + indirect + contingency + other + site + land', true);
  cline('nrvat', 'Non-recoverable VAT (capitalised)', `IF(${R('vatNonRec')}=1,(${cRef.fci}-${R('landPurchase')}-${cRef.customs})*${R('vatRate')},0)`, cap.nonRecoverableVat, 'VAT × (FCI − land − customs) if not recoverable');
  cline('startup', 'Start-up expenses', `${R('startupPct')}*${cRef.fci}`, cap.startup, '% × FCI');
  cline('wc', 'Working capital', `${R('workingCapitalPct')}*${cRef.fci}`, cap.workingCapital, '% × FCI');
  cline('tci', 'Total capital investment (TCI)', `${cRef.fci}+${cRef.nrvat}+${cRef.startup}+${cRef.wc}`, cap.tci, 'FCI + VAT + start-up + WC', true);
  void L;

  // ---------------- OPEX
  const ox = wb.addWorksheet('OPEX');
  ox.columns = [{ header: 'Item', width: 40 }, { header: 'Qty / unit', width: 14 }, { header: 'Price', width: 14 }, { header: 'Imported / Omani', width: 16 }, { header: 'OMR per unit', width: 16 }, { header: 'OMR per year', width: 18 }];
  styleHead(ox.getRow(1));
  let orow = 2;
  const prodSS = i.capacity * i.utilisation * i.salesFraction;
  ox.getCell(orow, 1).value = `Steady-state production (${i.unit}/yr)`;
  ox.getCell(orow, 6).value = { formula: `${R('capacity')}*${R('utilisation')}*${R('salesFraction')}`, result: prodSS };
  ox.getCell(orow, 6).numFmt = NUM;
  const P = `OPEX!$F$${orow}`;
  orow++;
  const vatUpRes = i.vatMode === 'nonRecoverable' ? 1 + i.vatRate : 1;
  ox.getCell(orow, 1).value = 'VAT uplift on purchases (non-recoverable VAT)';
  ox.getCell(orow, 6).value = { formula: `IF(${R('vatNonRec')}=1,1+${R('vatRate')},1)`, result: vatUpRes };
  const VU = `OPEX!$F$${orow}`;
  orow += 2;
  ox.getCell(orow, 1).value = 'Variable costs';
  ox.getCell(orow, 1).font = { bold: true };
  orow++;
  const varStart = orow;
  for (const rm of i.rawMaterials) {
    ox.getCell(orow, 1).value = `${rm.name} (${rm.unit}/${i.unit})`;
    setIn(ox.getCell(orow, 2), rm.qtyPerUnit);
    setIn(ox.getCell(orow, 3), rm.price);
    setIn(ox.getCell(orow, 4), rm.importedShare ?? 0);
    const per = rm.qtyPerUnit * rm.price * (1 + (i.customsExempt ? 0 : (rm.importedShare ?? 0) * i.customsRate)) * vatUpRes;
    ox.getCell(orow, 5).value = { formula: `B${orow}*C${orow}*(1+IF(${R('customsExempt')}=1,0,D${orow}*${R('customsRate')}))*${VU}`, result: per };
    ox.getCell(orow, 6).value = { formula: `E${orow}*${P}`, result: per * prodSS };
    orow++;
  }
  const util: [string, string, number][] = [
    ['Electricity', `${R('electricityKwhPerUnit')}*${R('electricityPrice')}*${VU}`, i.electricityKwhPerUnit * i.electricityPrice * vatUpRes],
    ['Water', `${R('waterM3PerUnit')}*${R('waterPrice')}*${VU}`, i.waterM3PerUnit * i.waterPrice * vatUpRes],
    ['Natural gas', `${R('gasMMBtuPerUnit')}*${R('gasPriceUsd')}*${R('fx')}*${VU}`, i.gasMMBtuPerUnit * i.gasPriceUsd * 0.3845 * vatUpRes],
    ['Diesel', `${R('fuelLPerUnit')}*${R('fuelPrice')}*${VU}`, i.fuelLPerUnit * i.fuelPrice * vatUpRes],
    ['Consumables', `${R('consumablesPerUnit')}*${VU}`, i.consumablesPerUnit * vatUpRes],
    ['Packaging', `${R('packagingPerUnit')}*${VU}`, i.packagingPerUnit * vatUpRes],
    ['Product transport', `${R('transportTonnesPerUnit')}*${R('transportKmToMarket')}*${R('freightRate')}*${VU}`, i.transportTonnesPerUnit * i.transportKmToMarket * i.freightRate * vatUpRes],
    ['Other variable', `${R('otherVariablePerUnit')}*${VU}`, i.otherVariablePerUnit * vatUpRes],
  ];
  for (const [l, f, res] of util) {
    ox.getCell(orow, 1).value = l;
    ox.getCell(orow, 5).value = { formula: f, result: res };
    ox.getCell(orow, 6).value = { formula: `E${orow}*${P}`, result: res * prodSS };
    orow++;
  }
  const varEnd = orow - 1;
  ox.getCell(orow, 1).value = 'Variable cost per unit (excl. selling)';
  const varPerRes = prodSS > 0 ? (r.opex.variableAnnual - r.opex.variable.find((v) => v.key === 'marketing')!.annual) / prodSS : 0;
  ox.getCell(orow, 5).value = { formula: `SUM(E${varStart}:E${varEnd})`, result: varPerRes };
  ox.getCell(orow, 6).value = { formula: `SUM(F${varStart}:F${varEnd})`, result: varPerRes * prodSS };
  ox.getRow(orow).font = { bold: true };
  const VPU = `OPEX!$E$${orow}`;
  orow += 2;
  ox.getCell(orow, 1).value = 'By-products';
  ox.getCell(orow, 1).font = { bold: true };
  orow++;
  const byStart = orow;
  for (const by of i.byProducts) {
    ox.getCell(orow, 1).value = `${by.name} (${by.unit}/${i.unit})`;
    setIn(ox.getCell(orow, 2), by.qtyPerUnit);
    setIn(ox.getCell(orow, 3), by.price);
    ox.getCell(orow, 5).value = { formula: `B${orow}*C${orow}`, result: by.qtyPerUnit * by.price };
    orow++;
  }
  ox.getCell(orow, 1).value = 'By-product revenue per unit';
  const byPerRes = i.byProducts.reduce((s, x) => s + x.qtyPerUnit * x.price, 0);
  ox.getCell(orow, 5).value = i.byProducts.length ? { formula: `SUM(E${byStart}:E${orow - 1})`, result: byPerRes } : 0;
  const BPU = `OPEX!$E$${orow}`;
  orow += 2;
  ox.getCell(orow, 1).value = 'Labour (count, monthly salary, Omani = 1)';
  ox.getCell(orow, 1).font = { bold: true };
  orow++;
  const labStart = orow;
  for (const l of i.labour) {
    ox.getCell(orow, 1).value = l.role;
    setIn(ox.getCell(orow, 2), l.count);
    setIn(ox.getCell(orow, 3), l.monthlySalary);
    setIn(ox.getCell(orow, 4), l.omani ? 1 : 0);
    const res = staffCost(l, i);
    ox.getCell(orow, 6).value = { formula: `B${orow}*12*(C${orow}+IF(D${orow}=1,${R('socialOmani')}*MIN(C${orow},${SOCIAL_CEILING_OMR}),(${R('socialExpat')}+${R('expatOverhead')})*C${orow}))`, result: res };
    orow++;
  }
  const labEnd = orow - 1;
  orow++;
  ox.getCell(orow, 1).value = 'Fixed costs';
  ox.getCell(orow, 1).font = { bold: true };
  orow++;
  const fxStart = orow;
  const fixedRows: [string, string, number][] = [
    ['Labour incl. social insurance', `SUM(F${labStart}:F${labEnd})`, r.opex.labourAnnual],
    ['Maintenance', `${R('maintenancePct')}*${cRef.fci}*${VU}`, i.maintenancePct * cap.fci * vatUpRes],
    ['Insurance', `${R('insurancePct')}*${cRef.fci}`, i.insurancePct * cap.fci],
    ['Land rent', `${R('landArea')}*${R('landRentPerM2')}*${VU}`, i.landArea * i.landRentPerM2 * vatUpRes],
    ['Overhead & administration', `${R('adminPctOfLabour')}*F${fxStart}`, i.adminPctOfLabour * r.opex.labourAnnual],
    ['Licences & permits', `${R('licencesAnnual')}`, i.licencesAnnual],
    ['Other fixed', `${R('otherFixedAnnual')}*${VU}`, i.otherFixedAnnual * vatUpRes],
  ];
  for (const [l, f, res] of fixedRows) {
    ox.getCell(orow, 1).value = l;
    ox.getCell(orow, 6).value = { formula: f, result: res };
    orow++;
  }
  ox.getCell(orow, 1).value = 'Total fixed OPEX';
  ox.getCell(orow, 6).value = { formula: `SUM(F${fxStart}:F${orow - 1})`, result: r.opex.fixedAnnual };
  ox.getRow(orow).font = { bold: true };
  const FIX = `OPEX!$F$${orow}`;
  orow++;
  ox.getCell(orow, 1).value = 'of which Omani salaries incl. social insurance and overhead (escalate at the Omani increment)';
  ox.getCell(orow, 6).value = { formula: `SUMIF(D${labStart}:D${labEnd},1,F${labStart}:F${labEnd})*(1+${R('adminPctOfLabour')})`, result: r.opex.omaniLabourWithOverhead };
  const OMN = `OPEX!$F$${orow}`;
  for (let rr = 2; rr <= orow; rr++) for (const cc of [5, 6]) ox.getCell(rr, cc).numFmt = cc === 5 ? NUM3 : NUM;

  // ---------------- CashFlow
  const cf = wb.addWorksheet('CashFlow');
  const cols = ['t', 'Year', 'Phase', 'Ramp', 'Capex phasing', 'Utilisation', 'Production', 'Revenue', 'By-products', 'Variable cost', 'Fixed cost', 'EBITDA', 'Tax depreciation', 'EBIT', 'Holiday', 'Losses b/f', 'Taxable income', 'Losses used', 'Losses c/f', 'Tax (unlevered)', 'CAPEX', 'WC level', 'ΔWC', 'VAT timing', 'Salvage', 'FCFF', 'Discount factor', 'Discounted FCFF', 'Cumulative FCFF'];
  cf.columns = cols.map((h) => ({ header: h, width: h.length > 10 ? 15 : 11 }));
  styleHead(cf.getRow(1));
  const C = Math.max(1, Math.round(i.constructionYears));
  const LT = Math.max(1, Math.round(i.lifetime));
  const T = C + LT;
  const ph = (() => {
    const p = Array.from({ length: C }, (_, t) => i.capexPhasing[t] ?? 0);
    const s = p.reduce((x, y) => x + y, 0) || 1;
    return p.map((v) => v / s);
  })();
  const DR = 'CashFlow!$AF$4';
  const col = (n: number) => String.fromCharCode(64 + n);
  for (let t = 0; t < T; t++) {
    const rr = t + 2;
    const op = t >= C;
    const k = t - C;
    const x = r.rows[t];
    const ramp = op ? (k < i.rampUp.length ? i.rampUp[k] : 1) : 0;
    const set = (c: number, v: ExcelJS.CellValue, fmt = NUM) => {
      const cell = cf.getCell(rr, c);
      cell.value = v;
      cell.numFmt = fmt;
    };
    set(1, t, '0');
    set(2, x.year, '0');
    set(3, op ? 'operation' : 'construction', '@');
    setIn(cf.getCell(rr, 4), ramp);
    setIn(cf.getCell(rr, 5), op ? 0 : ph[t]);
    set(6, { formula: `IF(C${rr}="operation",${R('utilisation')}*D${rr}*${R('salesFraction')},0)`, result: x.utilisation }, PCT);
    set(7, { formula: `${R('capacity')}*F${rr}`, result: x.production });
    set(8, { formula: `G${rr}*${R('price')}*(1+${R('priceEscalation')})^A${rr}`, result: x.revenue });
    set(9, { formula: `G${rr}*${BPU}*(1+${R('priceEscalation')})^A${rr}`, result: x.byProductRevenue });
    set(10, { formula: `IF(C${rr}="operation",G${rr}*${VPU}*(1+${R('costEscalation')})^A${rr}+${R('marketingPctRevenue')}*H${rr},0)`, result: x.variableCost });
    set(11, { formula: `IF(C${rr}="operation",(${FIX}-${OMN})*(1+${R('costEscalation')})^A${rr}+${OMN}*(1+${R('labourEscalation')})^A${rr},0)`, result: x.fixedCost });
    set(12, { formula: `H${rr}+I${rr}-J${rr}-K${rr}`, result: x.ebitda });
    set(13, x.depreciation);
    set(14, { formula: `L${rr}-M${rr}`, result: x.ebit });
    set(15, { formula: `IF(AND(C${rr}="operation",A${rr}-${C}<${R('taxHolidayYears')}),1,0)`, result: op && k < i.taxHolidayYears ? 1 : 0 }, '0');
    // Losses b/f = previous c/f less losses expiring unused this year (expiry exported from the engine).
    set(16, rr === 2 ? 0 : { formula: `S${rr - 1}-${x.lossesExpiredUnlevered}` });
    set(17, { formula: `IF(C${rr}="operation",IF(O${rr}=1,0,MAX(0,N${rr}-P${rr})),0)` });
    set(18, { formula: `IF(C${rr}="operation",IF(O${rr}=1,0,MIN(P${rr},MAX(0,N${rr}))),0)` });
    set(19, { formula: `IF(C${rr}="operation",P${rr}-R${rr}+MAX(0,-N${rr}),P${rr})` });
    set(20, { formula: `Q${rr}*${R('citRate')}` });
    set(21, { formula: `E${rr}*(${cRef.fci}+${cRef.nrvat})${t === C - 1 ? `+${cRef.startup}` : ''}`, result: x.capex });
    set(22, { formula: `IF(AND(C${rr}="operation",A${rr}-${C}<${LT - 1}),${cRef.wc}*MIN(1,F${rr}/(${R('utilisation')}*${R('salesFraction')}))*(1+${R('costEscalation')})^A${rr},0)` });
    set(23, { formula: rr === 2 ? `IF(C${rr}="operation",V${rr},0)` : `IF(C${rr}="operation",V${rr}-V${rr - 1},0)`, result: x.workingCapitalChange });
    set(24, x.vatTiming);
    set(25, x.salvage);
    set(26, { formula: `L${rr}-T${rr}-U${rr}-W${rr}+X${rr}+Y${rr}`, result: x.fcffUnlevered });
    set(27, { formula: `1/(1+${DR})^A${rr}`, result: 1 / Math.pow(1 + a.result.kpis.discountRate, t) }, '0.0000');
    set(28, { formula: `Z${rr}*AA${rr}`, result: x.discountedFcff });
    set(29, { formula: rr === 2 ? `Z${rr}` : `AC${rr - 1}+Z${rr}`, result: x.cumulativeFcff });
  }
  const last = T + 1;
  // Summary block
  const sum = [
    ['WACC', `${R('debtFraction')}*${R('interestRate')}*(1-${R('citRate')})+(1-${R('debtFraction')})*${R('costOfEquity')}`, a.result.kpis.wacc, PCT],
    ['Discount rate used', i.discountRateOverride === null ? 'AF3' : `${i.discountRateOverride}`, a.result.kpis.discountRate, PCT],
    ['NPV (workbook)', `SUM(AB2:AB${last})`, a.result.kpis.npv, NUM],
    ['IRR (workbook)', `IFERROR(IRR(Z2:Z${last}),IRR(Z2:Z${last},-0.2))`, a.result.kpis.irr ?? 0, PCT],
    ['NPV (platform engine)', null, a.result.kpis.npv, NUM],
    ['Check: workbook − engine', 'AF5-AF7', 0, NUM],
    ['Total capital investment', `${cRef.tci}`, cap.tci, NUM],
    ['Steady-state revenue (base-year prices)', `${R('capacity')}*${R('utilisation')}*${R('salesFraction')}*${R('price')}`, prodSS * i.price, NUM],
  ] as const;
  cf.getCell(2, 31).value = 'Summary';
  cf.getCell(2, 31).font = { bold: true };
  cf.getColumn(31).width = 28;
  cf.getColumn(32).width = 18;
  sum.forEach(([l, f, res, fmt], k) => {
    const rr = 3 + k;
    cf.getCell(rr, 31).value = l;
    const c = cf.getCell(rr, 32);
    c.value = f === null ? res : { formula: f, result: res };
    c.numFmt = fmt;
    if (l.startsWith('Check')) c.font = { bold: true, color: { argb: 'FF1E7D4F' } };
  });
  cf.views = [{ state: 'frozen', xSplit: 3, ySplit: 1 }];
  void col;

  // ---------------- Sensitivity & scenarios (values)
  const se = wb.addWorksheet('Sensitivity');
  se.columns = [{ header: 'Driver', width: 36 }, { header: 'Low', width: 10 }, { header: 'High', width: 10 }, { header: 'NPV low', width: 16 }, { header: 'NPV high', width: 16 }, { header: 'Basis', width: 80 }];
  styleHead(se.getRow(1));
  for (const t of a.tor.bars) se.addRow([t.label, t.low, t.high, t.npvLow, t.npvHigh, t.basis]);
  se.addRow([]);
  se.addRow(['Scenario', 'NPV', 'IRR', 'Payback (yr)']).font = { bold: true };
  for (const s of a.scen) se.addRow([s.def.label, s.result.kpis.npv, s.result.kpis.irr, s.result.kpis.paybackSimple]);
  se.addRow([]);
  se.addRow(['Monte Carlo', `${a.mc.n} runs`, 'seed 20261208']).font = { bold: true };
  se.addRow(['P(NPV > 0)', a.mc.probPositive]);
  se.addRow(['P10 / P50 / P90', a.mc.p10, a.mc.p50, a.mc.p90]);

  // ---------------- Sources
  const so = wb.addWorksheet('Sources');
  so.columns = [{ header: 'Input', width: 26 }, { header: 'Class', width: 22 }, { header: 'Sources', width: 60 }, { header: 'Confidence', width: 12 }, { header: 'Note', width: 90 }];
  styleHead(so.getRow(1));
  for (const [k, p] of Object.entries(b.prov)) so.addRow([k, CLASS_LABEL[p.cls] ?? p.cls, p.sources.map((s) => { const x = source(s); return x ? `${x.publisher}: ${x.title} (${x.url})` : s; }).join('\n'), p.confidence, p.note ?? '']);

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function styleHead(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  row.eachCell((c) => (c.fill = HEAD_FILL));
}
function setIn(c: ExcelJS.Cell, v: number) {
  c.value = v;
  c.fill = INPUT_FILL;
}
